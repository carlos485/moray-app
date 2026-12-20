import { MIN_MASTER_KEY_LENGTH } from './types';

export type StrengthLevel = 0 | 1 | 2 | 3 | 4;

const GOOD_LENGTH = 16;
const GREAT_LENGTH = 24;
const GOOD_CLASSES = 3;
const CHARACTER_CLASSES = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/];

function classCount(key: string): number {
  return CHARACTER_CLASSES.filter((pattern) => pattern.test(key)).length;
}

/**
 * 0 empty, 1 too short to accept, 2 acceptable, 3 good, 4 very good. Only length and variety:
 * the vault's real protection is the length floor and Argon2id, this just guides the choice.
 */
export function masterKeyStrength(key: string): StrengthLevel {
  if (key === '') return 0;
  if (key.length < MIN_MASTER_KEY_LENGTH) return 1;
  const varied = classCount(key) >= GOOD_CLASSES;
  let level = 2;
  if (key.length >= GOOD_LENGTH || varied) level += 1;
  if (key.length >= GREAT_LENGTH && varied) level += 1;
  return level as StrengthLevel;
}
