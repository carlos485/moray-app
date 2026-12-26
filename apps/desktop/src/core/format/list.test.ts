import { describe, expect, it } from 'vitest';
import { joinNames } from './list';

describe('joinNames', () => {
  it.each([
    [[], ''],
    [['Básicos'], 'Básicos'],
    [['httpbin', 'postman-echo'], 'httpbin y postman-echo'],
    [['Básicos', 'Autenticación', 'Scripts'], 'Básicos, Autenticación y Scripts'],
  ])('should_join_%j_as_%j', (names, expected) => {
    expect(joinNames(names)).toBe(expected);
  });
});
