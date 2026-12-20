import type { Evaluator } from './runtime';

const AsyncFunction = Object.getPrototypeOf(async function () {
  /* only used to reach the AsyncFunction constructor */
}).constructor as new (...args: string[]) => (...values: unknown[]) => Promise<unknown>;

/** The script is the body of an async function, so `await` works at its top level. */
export const evaluateScript: Evaluator = async (code, moray) => {
  await new AsyncFunction('moray', code)(moray);
};
