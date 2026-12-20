import type { ScriptInput, ScriptOutput } from '../../core/scripts/types';

/** SPEC §8.3: a script that runs longer than this is stopped. */
export const SCRIPT_TIMEOUT_MS = 5000;

/** The slice of `Worker` the runner uses, so tests can stand in for it. */
export interface WorkerLike {
  postMessage: (data: unknown) => void;
  terminate: () => void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
}

export interface ScriptRunner {
  run: (input: ScriptInput) => Promise<ScriptOutput>;
}

function failedOutput(input: ScriptInput, message: string): ScriptOutput {
  return {
    request: input.request,
    envChanges: [],
    tests: [],
    logs: [{ level: 'error', text: message }],
    error: message,
  };
}

/**
 * One fresh worker per run, always terminated afterwards: a script cannot leave anything
 * behind for the next one, and an endless loop cannot outlive its timeout.
 */
export function createScriptRunner(
  createWorker: () => WorkerLike,
  timeoutMs: number = SCRIPT_TIMEOUT_MS,
): ScriptRunner {
  return {
    run: (input) =>
      new Promise<ScriptOutput>((resolve) => {
        const worker = createWorker();
        const finish = (output: ScriptOutput) => {
          clearTimeout(timer);
          worker.terminate();
          resolve(output);
        };
        const fail = (message: string) => finish(failedOutput(input, message));
        const timer = setTimeout(() => fail(input.messages.timeout), timeoutMs);

        worker.onmessage = (event) => finish(event.data as ScriptOutput);
        worker.onerror = (event) => fail(event.message || input.messages.workerFailed);
        worker.postMessage(input);
      }),
  };
}
