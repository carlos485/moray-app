import { describe, expect, it } from 'vitest';
import { BLOCKED_GLOBALS, lockdown } from './lockdown';

function worldWithNetwork() {
  const inherited = Object.fromEntries(BLOCKED_GLOBALS.map((name) => [name, () => 'inherited']));
  const base = Object.create(null, {}) as Record<string, unknown>;
  Object.entries(inherited).forEach(([name, value]) => {
    Object.defineProperty(base, name, { value, configurable: true, writable: true });
  });
  const global = Object.create(base) as Record<string, unknown>;
  Object.defineProperty(global, 'fetch', {
    value: () => 'own',
    configurable: true,
    writable: true,
  });
  return global;
}

describe('lockdown', () => {
  it('should_remove_network_and_messaging_apis_wherever_they_are_defined', () => {
    const world = worldWithNetwork();

    lockdown(world);

    BLOCKED_GLOBALS.forEach((name) => expect(world[name]).toBeUndefined());
  });

  it('should_not_let_a_script_put_the_apis_back', () => {
    const world = worldWithNetwork();
    lockdown(world);

    expect(() => {
      'use strict';
      world.fetch = () => 'restored';
    }).toThrow();
    expect(world.fetch).toBeUndefined();
  });

  it('should_leave_unrelated_globals_alone', () => {
    const world = worldWithNetwork();
    world.JSON = JSON;

    lockdown(world);

    expect(world.JSON).toBe(JSON);
  });
});
