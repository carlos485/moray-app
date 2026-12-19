import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// Rendering the shell with CodeMirror takes over a second when every test file runs in parallel
// on a busy machine; the 1 s default made `findBy*` fail without any real problem.
const ASYNC_UTIL_TIMEOUT_MS = 5_000;
configure({ asyncUtilTimeout: ASYNC_UTIL_TIMEOUT_MS });

afterEach(cleanup);
