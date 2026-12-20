import { createScriptRunner, type ScriptRunner, type WorkerLike } from './script-runner';

/** The app's runner: scripts run in a dedicated Web Worker with no access to Tauri (SPEC §8.3). */
export const workerScriptRunner: ScriptRunner = createScriptRunner(
  () =>
    new Worker(new URL('./script-worker.ts', import.meta.url), {
      type: 'module',
    }) as unknown as WorkerLike,
);
