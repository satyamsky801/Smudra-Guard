import type { OfflineHarborCache } from '../types/marine';

const CACHE_KEY = 'samudra_guard_harbor_cache_v1';

export function saveOfflineHarborCache(cache: OfflineHarborCache): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function loadOfflineHarborCache(): OfflineHarborCache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineHarborCache;
    if (!parsed || !parsed.telemetry || !parsed.safeHarbor) return null;
    return parsed;
  } catch {
    return null;
  }
}
