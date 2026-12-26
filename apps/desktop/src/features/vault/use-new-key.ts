import { useState } from 'react';
import { MIN_MASTER_KEY_LENGTH } from '../../core/vault/types';

/** A master key being chosen: typed twice and long enough. */
export function useNewKey() {
  const [key, setKey] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const longEnough = key.length >= MIN_MASTER_KEY_LENGTH;
  const matches = key !== '' && confirmation === key;
  return {
    key,
    setKey,
    confirmation,
    setConfirmation,
    longEnough,
    matches,
    isValid: longEnough && matches,
  };
}

export type NewKey = ReturnType<typeof useNewKey>;
