import type { ReactNode } from 'react';

/**
 * A form that does not decide where it is shown: its host places the fields and the submit
 * button, e.g. in a dialog or inside a tab.
 */
export interface FormParts {
  body: ReactNode;
  submit: ReactNode;
}
