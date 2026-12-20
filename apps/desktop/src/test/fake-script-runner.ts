import { evaluateScript } from '../core/scripts/evaluator';
import { runScript } from '../core/scripts/runtime';
import type { ScriptRunner } from '../data/scripts/script-runner';

/** Runs scripts in the test process: same runtime as the worker, minus the thread and its lockdown. */
export const inProcessScriptRunner: ScriptRunner = {
  run: (input) => runScript(input, evaluateScript),
};
