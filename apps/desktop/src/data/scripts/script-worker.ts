import { evaluateScript } from '../../core/scripts/evaluator';
import { lockdown } from '../../core/scripts/lockdown';
import { runScript } from '../../core/scripts/runtime';
import type { ScriptInput } from '../../core/scripts/types';

/** The few parts of the worker scope this file touches (the project does not load the WebWorker lib). */
interface WorkerScope {
  onmessage: ((event: { data: ScriptInput }) => void) | null;
  postMessage: (data: unknown) => void;
}

const scope = globalThis as unknown as WorkerScope;
// Taken before the lockdown removes it, so only this file can answer the app.
const reply = scope.postMessage.bind(scope);

scope.onmessage = (event) => {
  lockdown();
  void runScript(event.data, evaluateScript).then(reply);
};
