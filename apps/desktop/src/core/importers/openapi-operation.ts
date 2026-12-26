import type { Body, FormField, KeyValue, PathParam } from '../model';
import { HttpMethod } from '../model';
import { applyParamsToUrl } from '../url/url';
import { asArray, asRecord, asString, type JsonRecord } from './json-guards';
import { exampleFromSchema, resolveRef } from './openapi-schema';
import type { ImportedEndpoint } from './types';

const PATH_PARAMETER = /\{([A-Za-z_][\w]*)\}/g;
const IMPLICIT_HEADERS = new Set(['authorization', 'content-type', 'accept']);
const JSON_MEDIA = 'json';
const URLENCODED_MEDIA = 'application/x-www-form-urlencoded';
const MULTIPART_MEDIA = 'multipart/form-data';
const JSON_INDENT = 2;

type Parameter = JsonRecord;

function textOf(value: unknown): string {
  if (value === undefined || value === null) return '';
  return typeof value === 'object' ? JSON.stringify(value) : asString(value);
}

function resolvedParameters(document: JsonRecord, ...lists: unknown[]): Parameter[] {
  const byIdentity = new Map<string, Parameter>();
  for (const list of lists) {
    for (const entry of asArray(list)) {
      const parameter = asRecord(resolveRef(document, entry));
      if (parameter)
        byIdentity.set(`${asString(parameter.in)}:${asString(parameter.name)}`, parameter);
    }
  }
  return [...byIdentity.values()];
}

function declaredValue(document: JsonRecord, parameter: Parameter): string {
  const schema = asRecord(resolveRef(document, parameter.schema));
  const declared = parameter.example ?? schema?.example ?? parameter.default ?? schema?.default;
  return textOf(declared);
}

/** Required parameters and those with a declared value start enabled; the rest are listed off. */
function toKeyValue(document: JsonRecord, parameter: Parameter): KeyValue {
  const value = declaredValue(document, parameter);
  return {
    key: asString(parameter.name),
    value,
    enabled: parameter.required === true || value !== '',
  };
}

function ofLocation(parameters: Parameter[], location: string): Parameter[] {
  return parameters.filter((parameter) => asString(parameter.in) === location);
}

function jsonBody(document: JsonRecord, example: unknown, schema: unknown): Body {
  const value = example ?? exampleFromSchema(document, schema);
  return { type: 'json', content: JSON.stringify(value, null, JSON_INDENT) };
}

function isBinary(property: JsonRecord): boolean {
  return property.format === 'binary' || property.type === 'file';
}

function propertiesOf(document: JsonRecord, schema: unknown): Array<[string, JsonRecord]> {
  const properties = asRecord(asRecord(resolveRef(document, schema))?.properties) ?? {};
  return Object.entries(properties).map(([name, property]) => [
    name,
    asRecord(resolveRef(document, property)) ?? {},
  ]);
}

function formFields(document: JsonRecord, schema: unknown): FormField[] {
  return propertiesOf(document, schema).map(([name, property]) =>
    isBinary(property)
      ? { key: name, value: '', enabled: true, kind: 'file' }
      : {
          key: name,
          value: textOf(exampleFromSchema(document, property)),
          enabled: true,
          kind: 'text',
        },
  );
}

function urlencodedFields(document: JsonRecord, schema: unknown): KeyValue[] {
  return propertiesOf(document, schema).map(([name, property]) => ({
    key: name,
    value: textOf(exampleFromSchema(document, property)),
    enabled: true,
  }));
}

function firstExample(media: JsonRecord): unknown {
  if (media.example !== undefined) return media.example;
  const first = asRecord(Object.values(asRecord(media.examples) ?? {})[0]);
  return first?.value;
}

function pickMediaType(content: JsonRecord): string | undefined {
  const types = Object.keys(content);
  return (
    types.find((type) => type.includes(JSON_MEDIA)) ??
    types.find((type) => type === URLENCODED_MEDIA) ??
    types.find((type) => type === MULTIPART_MEDIA) ??
    types[0]
  );
}

function bodyFromMedia(document: JsonRecord, mediaType: string, media: JsonRecord): Body {
  if (mediaType.includes(JSON_MEDIA)) return jsonBody(document, firstExample(media), media.schema);
  if (mediaType === URLENCODED_MEDIA) {
    return { type: 'urlencoded', fields: urlencodedFields(document, media.schema) };
  }
  if (mediaType === MULTIPART_MEDIA)
    return { type: 'form', fields: formFields(document, media.schema) };
  return {
    type: 'text',
    content: textOf(firstExample(media) ?? exampleFromSchema(document, media.schema)),
  };
}

function openApi3Body(document: JsonRecord, operation: JsonRecord): Body {
  const requestBody = asRecord(resolveRef(document, operation.requestBody));
  const content = asRecord(requestBody?.content) ?? {};
  const mediaType = pickMediaType(content);
  const media = mediaType ? asRecord(content[mediaType]) : null;
  return mediaType && media ? bodyFromMedia(document, mediaType, media) : { type: 'none' };
}

function swagger2Body(document: JsonRecord, operation: JsonRecord, parameters: Parameter[]): Body {
  const bodyParameter = ofLocation(parameters, 'body')[0];
  if (bodyParameter) return jsonBody(document, bodyParameter.example, bodyParameter.schema);
  const formParameters = ofLocation(parameters, 'formData');
  if (formParameters.length === 0) return { type: 'none' };
  const consumes = [...asArray(operation.consumes), ...asArray(document.consumes)].map(asString);
  const hasFile = formParameters.some((parameter) => parameter.type === 'file');
  if (hasFile || consumes.includes(MULTIPART_MEDIA)) {
    return {
      type: 'form',
      fields: formParameters.map((parameter) => ({
        key: asString(parameter.name),
        value: parameter.type === 'file' ? '' : declaredValue(document, parameter),
        enabled: true,
        kind: parameter.type === 'file' ? 'file' : 'text',
      })),
    };
  }
  return {
    type: 'urlencoded',
    fields: formParameters.map((parameter) => toKeyValue(document, parameter)),
  };
}

function toPath(path: string): string {
  return path.replace(PATH_PARAMETER, ':$1');
}

function nameOf(operation: JsonRecord, method: string, path: string): string {
  return asString(operation.summary) || asString(operation.operationId) || `${method} ${path}`;
}

export interface OperationInput {
  document: JsonRecord;
  path: string;
  method: HttpMethod;
  pathItem: JsonRecord;
  operation: JsonRecord;
  isSwagger2: boolean;
}

function readPathParams(document: JsonRecord, parameters: Parameter[]): PathParam[] {
  return ofLocation(parameters, 'path').flatMap((parameter) => {
    const name = asString(parameter.name);
    const value = declaredValue(document, parameter);
    const description = asString(parameter.description);
    if (value === '' && description === '') return [];
    return [{ name, value, ...(description !== '' && { description }) }];
  });
}

export function readOperation(input: OperationInput): ImportedEndpoint {
  const { document, path, method, pathItem, operation, isSwagger2 } = input;
  const parameters = resolvedParameters(document, pathItem.parameters, operation.parameters);
  const params = ofLocation(parameters, 'query').map((parameter) =>
    toKeyValue(document, parameter),
  );
  const pathParams = readPathParams(document, parameters);
  const headers = ofLocation(parameters, 'header')
    .filter((parameter) => !IMPLICIT_HEADERS.has(asString(parameter.name).toLowerCase()))
    .map((parameter) => toKeyValue(document, parameter));

  return {
    name: nameOf(operation, method, path),
    method,
    url: applyParamsToUrl(toPath(path), params),
    params,
    ...(pathParams.length > 0 && { pathParams }),
    headers,
    body: isSwagger2
      ? swagger2Body(document, operation, parameters)
      : openApi3Body(document, operation),
    auth: { type: 'inherit' },
    preScript: '',
    postScript: '',
  };
}
