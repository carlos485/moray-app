const DYNAMIC_PREFIX = '$';
const RANDOM_INT_MAX = 1000;

export interface DynamicProvider {
  uuid(): string;
  now(): Date;
  randomInt(): number;
}

export const systemDynamicProvider: DynamicProvider = {
  uuid: () => crypto.randomUUID(),
  now: () => new Date(),
  randomInt: () => Math.floor(Math.random() * RANDOM_INT_MAX),
};

export function isDynamicName(name: string): boolean {
  return name.startsWith(DYNAMIC_PREFIX);
}

export function resolveDynamic(name: string, provider: DynamicProvider): string | null {
  switch (name) {
    case '$uuid':
      return provider.uuid();
    case '$timestamp':
      return String(Math.floor(provider.now().getTime() / 1000));
    case '$isoTimestamp':
      return provider.now().toISOString();
    case '$randomInt':
      return String(provider.randomInt());
    default:
      return null;
  }
}
