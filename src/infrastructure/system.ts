import type { Clock, IdGenerator } from '../application/ports';
import { toIsoDate } from '../domain/dates';

export const systemClock: Clock = {
  today: () => toIsoDate(new Date()),
  nowIso: () => new Date().toISOString(),
};

export const uuid: IdGenerator = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Ask the browser not to evict our data under storage pressure (important on Android). */
export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}
