import type { ImportFailureReason, ImportWarning } from '../../core/importers/types';
import { es } from '../../i18n/es';

const FAILURES: Record<ImportFailureReason, string> = {
  empty: es.importer.failures.empty,
  'invalid-json': es.importer.failures.invalidJson,
  'invalid-document': es.importer.failures.invalidDocument,
  'unsupported-version': es.importer.failures.unsupportedVersion,
  'no-url': es.importer.failures.noUrl,
};

export function failureMessage(reason: ImportFailureReason): string {
  return FAILURES[reason];
}

export function warningMessage(warning: ImportWarning): string {
  const messages = es.importer.warnings;
  switch (warning.kind) {
    case 'scripts-not-converted':
      return messages.scriptsNotConverted(warning.endpoint);
    case 'unsupported-body':
      return messages.unsupportedBody(warning.endpoint, warning.mode);
    case 'unsupported-auth':
      return messages.unsupportedAuth(warning.where, warning.type);
    case 'unknown-option':
      return messages.unknownOption(warning.option);
  }
}
