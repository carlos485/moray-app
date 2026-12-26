import { es } from '../../i18n/es';
import type { SendFailure } from '../../state/response-store';

/** Every message says what happened and what to do next (SPEC §14). */
export function failureMessage(failure: SendFailure): string {
  const notices = es.response.notices;
  switch (failure.kind) {
    case 'relativeUrl':
      return notices.relativeUrl;
    case 'unresolvedVariables':
      return notices.unresolved(failure.names);
    case 'missingPathParams':
      return notices.missingPathParams(failure.names);
    case 'timeout':
      return notices.timeout;
    case 'cancelled':
      return notices.cancelled;
    case 'network':
      return notices.network(failure.message);
    case 'invalidRequest':
      return notices.invalidRequest(failure.message);
    case 'fileUnavailable':
      return notices.fileUnavailable(failure.path);
    case 'oauth2':
      return notices.oauth2(failure.message);
    case 'script':
      return notices.scriptFailed(failure.message);
    case 'vaultNotOpen':
      return notices.vaultNotOpen;
    case 'protectedValueMissing':
      return notices.protectedValueMissing;
    case 'protectedValueUnreadable':
      return notices.protectedValueUnreadable;
  }
}
