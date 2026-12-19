const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 5 * 60 * 1_000;

/** Exponential backoff after `failures` consecutive failures, capped at 5 minutes (SPEC §12.5). */
export function retryDelayMs(failures: number): number {
  if (failures <= 0) return 0;
  return Math.min(BASE_DELAY_MS * 2 ** (failures - 1), MAX_DELAY_MS);
}

export function nextRetryAt(now: Date, failures: number): string {
  return new Date(now.getTime() + retryDelayMs(failures)).toISOString();
}

export function isDue(retryAt: string | null, now: Date): boolean {
  return retryAt === null || new Date(retryAt).getTime() <= now.getTime();
}
