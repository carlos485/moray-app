import { useState } from 'react';
import type { SealedValue } from '../../core/vault/types';
import type { PromptSubject } from '../../state/vault-store';
import { useProtectedValue, type ProtectedValueController } from './use-protected-value';

interface ExistingValue {
  value: string;
  isSecret: boolean;
  isProtected: boolean;
  sealed?: SealedValue | null;
}

export interface StoredVariableValue {
  value: string;
  isSecret: boolean;
  isProtected: boolean;
  sealed: SealedValue | null;
}

export interface VariableValueEditor {
  controller: ProtectedValueController;
  isSecret: boolean;
  setIsSecret: (isSecret: boolean) => void;
  isProtected: boolean;
  /** Unprotecting an existing value needs it unlocked first, so this may ask for the key. */
  changeProtected: (protectedNow: boolean) => Promise<void>;
  /** The columns to save: a protected value is encrypted and never kept as text. */
  build: () => Promise<StoredVariableValue>;
}

/** Secret / protected flags and the value of a variable dialog, kept consistent (SPEC §5.6). */
export function useVariableValue(
  variableId: string,
  existing: ExistingValue | undefined,
  subject?: PromptSubject,
): VariableValueEditor {
  const controller = useProtectedValue(variableId, existing, existing?.value ?? '', subject);
  const [isSecret, setIsSecret] = useState(existing?.isSecret ?? false);
  const [isProtected, setIsProtected] = useState(existing?.isProtected ?? false);

  const changeProtected = async (protectedNow: boolean) => {
    if (!protectedNow && !(await controller.unlock())) return;
    setIsProtected(protectedNow);
    // Every protected variable is also secret.
    if (protectedNow) setIsSecret(true);
  };

  const build = async (): Promise<StoredVariableValue> => {
    if (!isProtected) {
      return { value: controller.value, isSecret, isProtected: false, sealed: null };
    }
    return { value: '', isSecret: true, isProtected: true, sealed: await controller.seal() };
  };

  return { controller, isSecret, setIsSecret, isProtected, changeProtected, build };
}
