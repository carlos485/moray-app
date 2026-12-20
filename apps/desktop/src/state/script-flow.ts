import { applyPlansToContext, planEnvChange, type EnvPlan } from '../core/scripts/env-set';
import { applyRequestChanges, toScriptRequest } from '../core/scripts/request-changes';
import { snapshotVariables } from '../core/scripts/snapshot';
import type {
  ScriptLog,
  ScriptMessages,
  ScriptOutput,
  ScriptPhase,
  ScriptResponse,
  ScriptTestResult,
} from '../core/scripts/types';
import type { Endpoint } from '../core/model';
import type { VariableContext } from '../core/variables/types';
import type { HttpResponse } from '../data/http/http-client';
import type { ScriptRunner } from '../data/scripts/script-runner';
import { newId } from '../data/local/sql';

export interface ScriptSupport {
  runner: ScriptRunner;
  messages: ScriptMessages;
  /** Stores what `moray.env.set` decided; the send already uses the new values. */
  applyEnvPlans: (collectionId: string, plans: EnvPlan[]) => Promise<void>;
}

export type ReportedLog = ScriptLog & { phase: ScriptPhase };

/** What the Tests and Console tabs show for one send. */
export interface ScriptReport {
  tests: ScriptTestResult[];
  logs: ReportedLog[];
  /** A script that threw or timed out; a failed pre-script also stops the send. */
  failure: { phase: ScriptPhase; message: string } | null;
}

export const EMPTY_REPORT: ScriptReport = { tests: [], logs: [], failure: null };

/** The slice of a send that scripts read and edit. */
export interface ScriptedSend {
  endpoint: Endpoint;
  variables: VariableContext;
  preScript?: string;
  postScript?: string;
}

function hasCode(code: string | undefined): code is string {
  return code !== undefined && code.trim() !== '';
}

function mergeReport(
  previous: ScriptReport,
  phase: ScriptPhase,
  output: ScriptOutput,
  extraFailure: string | null = null,
): ScriptReport {
  const message = extraFailure ?? output.error;
  return {
    tests: [...previous.tests, ...output.tests],
    logs: [...previous.logs, ...output.logs.map((log) => ({ ...log, phase }))],
    failure: message === null ? previous.failure : { phase, message },
  };
}

function planChanges(output: ScriptOutput, variables: VariableContext): EnvPlan[] {
  return output.envChanges.flatMap((change) => {
    const plan = planEnvChange(change, variables, newId);
    return plan ? [plan] : [];
  });
}

export type PreScriptResult<Send extends ScriptedSend> =
  { ok: true; send: Send; report: ScriptReport } | { ok: false; report: ScriptReport };

/**
 * Runs the endpoint's pre-script before the request is built, so it edits the endpoint's own
 * templates and never sees a protected value (SPEC §8.2). The stored endpoint is not changed.
 */
export async function runPreScript<Send extends ScriptedSend>(
  support: ScriptSupport | null,
  send: Send,
): Promise<PreScriptResult<Send>> {
  if (!support || !hasCode(send.preScript)) return { ok: true, send, report: EMPTY_REPORT };
  const output = await support.runner.run({
    phase: 'pre',
    code: send.preScript,
    variables: snapshotVariables(send.variables),
    request: toScriptRequest(send.endpoint),
    response: null,
    messages: support.messages,
  });
  if (output.error !== null) {
    return { ok: false, report: mergeReport(EMPTY_REPORT, 'pre', output) };
  }
  try {
    const endpoint = applyRequestChanges(
      send.endpoint,
      output.request,
      support.messages.invalidMethod,
    );
    const plans = planChanges(output, send.variables);
    await support.applyEnvPlans(send.variables.collectionId, plans);
    return {
      ok: true,
      send: { ...send, endpoint, variables: applyPlansToContext(send.variables, plans) },
      report: mergeReport(EMPTY_REPORT, 'pre', output),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, report: mergeReport(EMPTY_REPORT, 'pre', output, message) };
  }
}

function toScriptResponse(response: HttpResponse): ScriptResponse {
  const headers: Record<string, string> = {};
  response.headers.forEach((header) => {
    headers[header.name.toLowerCase()] = header.value;
  });
  return {
    status: response.status,
    headers,
    text: response.bodyText ?? '',
    timeMs: response.timeMs,
    size: response.size,
  };
}

/** Runs the post-script on the (already masked) response. It never fails the send. */
export async function runPostScript(
  support: ScriptSupport | null,
  send: ScriptedSend,
  response: HttpResponse,
  previous: ScriptReport,
): Promise<ScriptReport> {
  if (!support || !hasCode(send.postScript)) return previous;
  const output = await support.runner.run({
    phase: 'post',
    code: send.postScript,
    variables: snapshotVariables(send.variables),
    request: toScriptRequest(send.endpoint),
    response: toScriptResponse(response),
    messages: support.messages,
  });
  if (output.error !== null) return mergeReport(previous, 'post', output);
  try {
    await support.applyEnvPlans(send.variables.collectionId, planChanges(output, send.variables));
    return mergeReport(previous, 'post', output);
  } catch (error) {
    return mergeReport(
      previous,
      'post',
      output,
      error instanceof Error ? error.message : String(error),
    );
  }
}
