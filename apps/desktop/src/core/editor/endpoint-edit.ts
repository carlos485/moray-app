import type { Endpoint, KeyValue } from '../model';
import { applyParamsToUrl, applyUrlToParams, extractPathParams, stripBaseUrl } from '../url/url';

export interface UrlEdit<Edited extends Endpoint> {
  endpoint: Edited;
  /** True when a pasted URL starting with the base URL was trimmed down to its path (SPEC §6.2). */
  baseUrlStripped: boolean;
}

export interface TabIndicators {
  params: number;
  headers: number;
  body: boolean;
  auth: boolean;
}

/** More than one character arriving at once is taken as a paste; typing never trims the URL. */
function isPaste(previous: string, input: string): boolean {
  return input.length - previous.length > 1;
}

/** `baseUrl` must already be interpolated: users paste the resolved URL, not the template. */
export function editUrl<Edited extends Endpoint>(
  endpoint: Edited,
  input: string,
  baseUrl: string | null,
): UrlEdit<Edited> {
  const { value, stripped } = stripBaseUrl(input, isPaste(endpoint.url, input) ? baseUrl : null);
  return {
    endpoint: { ...endpoint, url: value, params: applyUrlToParams(value, endpoint.params) },
    baseUrlStripped: stripped,
  };
}

export function editParams<Edited extends Endpoint>(endpoint: Edited, params: KeyValue[]): Edited {
  return { ...endpoint, params, url: applyParamsToUrl(endpoint.url, params) };
}

function countFilled(entries: KeyValue[]): number {
  return entries.filter((entry) => entry.enabled && entry.key.trim() !== '').length;
}

function hasBodyContent(endpoint: Endpoint): boolean {
  const { body } = endpoint;
  switch (body.type) {
    case 'none':
      return false;
    case 'json':
    case 'text':
      return body.content.trim() !== '';
    case 'urlencoded':
    case 'form':
      return countFilled(body.fields) > 0;
  }
}

export function tabIndicators(endpoint: Endpoint): TabIndicators {
  return {
    params: countFilled(endpoint.params) + extractPathParams(endpoint.url).length,
    headers: countFilled(endpoint.headers),
    body: hasBodyContent(endpoint),
    auth: endpoint.auth.type !== 'inherit',
  };
}
