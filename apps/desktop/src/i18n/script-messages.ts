import type { ScriptMessages } from '../core/scripts/types';
import { es } from './es';

/** The texts the script runtime writes, passed in because the worker cannot import the UI strings. */
export const scriptMessages: ScriptMessages = {
  protectedRead: es.scripts.protectedRead,
  protectedWrite: es.scripts.protectedWrite,
  invalidJson: es.scripts.invalidJson,
  timeout: es.scripts.timeout,
  workerFailed: es.scripts.workerFailed,
  invalidMethod: es.scripts.invalidMethod,
  matchers: es.scripts.matchers as unknown as ScriptMessages['matchers'],
};
