import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { evaluateScript } from '../../core/scripts/evaluator';
import { runScript } from '../../core/scripts/runtime';
import { scriptInput } from '../../core/scripts/test-fixtures';
import type { ScriptInput, ScriptOutput } from '../../core/scripts/types';
import { createScriptRunner, type WorkerLike } from './script-runner';

interface FakeWorker extends WorkerLike {
  terminated: number;
  received: unknown[];
}

function fakeWorker(onInput: (worker: FakeWorker, input: ScriptInput) => void): FakeWorker {
  const worker: FakeWorker = {
    terminated: 0,
    received: [],
    onmessage: null,
    onerror: null,
    terminate: () => {
      worker.terminated += 1;
    },
    postMessage: (data) => {
      worker.received.push(data);
      onInput(worker, data as ScriptInput);
    },
  };
  return worker;
}

describe('script runner', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('should_send_the_input_and_return_what_the_worker_answers', async () => {
    const worker = fakeWorker((self, input) => {
      void runScript(input, evaluateScript).then((output) => self.onmessage?.({ data: output }));
    });
    const runner = createScriptRunner(() => worker, 5000);

    const outputPromise = runner.run(scriptInput({ code: `moray.log('hi')` }));
    await vi.advanceTimersByTimeAsync(0);
    const output = await outputPromise;

    expect(output.logs).toEqual([{ level: 'log', text: 'hi' }]);
    expect(worker.received).toHaveLength(1);
  });

  it('should_always_terminate_the_worker_after_a_run', async () => {
    const worker = fakeWorker((self) => self.onmessage?.({ data: { tests: [] } }));

    await createScriptRunner(() => worker, 5000).run(scriptInput());

    expect(worker.terminated).toBe(1);
  });

  it('should_stop_a_script_that_never_answers_and_report_the_timeout', async () => {
    const worker = fakeWorker(() => undefined);
    const runner = createScriptRunner(() => worker, 5000);

    const outputPromise = runner.run(scriptInput());
    await vi.advanceTimersByTimeAsync(5000);
    const output: ScriptOutput = await outputPromise;

    expect(output.error).toBe('timeout');
    expect(output.logs).toEqual([{ level: 'error', text: 'timeout' }]);
    expect(worker.terminated).toBe(1);
  });

  it('should_report_a_worker_error_and_keep_the_request_unchanged', async () => {
    const worker = fakeWorker((self) => self.onerror?.({ message: 'boom' }));
    const input = scriptInput();

    const output = await createScriptRunner(() => worker, 5000).run(input);

    expect(output).toMatchObject({ error: 'boom', request: input.request, envChanges: [] });
  });

  it('should_use_a_generic_message_when_the_worker_error_has_none', async () => {
    const worker = fakeWorker((self) => self.onerror?.({}));

    const output = await createScriptRunner(() => worker, 5000).run(scriptInput());

    expect(output.error).toBe('worker failed');
  });

  it('should_use_a_new_worker_for_every_run', async () => {
    const created: FakeWorker[] = [];
    const runner = createScriptRunner(() => {
      const worker = fakeWorker((self) => self.onmessage?.({ data: { tests: [] } }));
      created.push(worker);
      return worker;
    }, 5000);

    await runner.run(scriptInput());
    await runner.run(scriptInput());

    expect(created).toHaveLength(2);
  });
});
