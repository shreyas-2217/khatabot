/**
 * In-process, minute-bucketed cache for parsed results. Gemini's free tier
 * meters requests per minute, so a duplicate message (double tap, Telegram
 * retry) within the same minute should reuse the previous parse instead of
 * spending another quota slot.
 */
export interface MinuteCacheOptions {
  /** Current time in ms. Injectable for tests. Defaults to Date.now. */
  now?: () => number;
  /** Upper bound on stored entries. Defaults to 200. */
  maxEntries?: number;
}

export interface MinuteCache<T> {
  get(key: string): T | null;
  set(key: string, value: T): void;
  size(): number;
}

const BUCKET_MS = 60_000;

export function createMinuteCache<T>({
  now = Date.now,
  maxEntries = 200,
}: MinuteCacheOptions = {}): MinuteCache<T> {
  const entries = new Map<string, { bucket: number; value: T }>();
  const bucketOf = (ms: number): number => Math.floor(ms / BUCKET_MS);

  function prune(currentBucket: number): void {
    for (const [key, entry] of entries) {
      if (entry.bucket !== currentBucket) entries.delete(key);
    }
  }

  return {
    get(key) {
      const entry = entries.get(key);
      if (!entry) return null;
      if (entry.bucket !== bucketOf(now())) {
        entries.delete(key);
        return null;
      }
      return entry.value;
    },
    set(key, value) {
      const current = bucketOf(now());
      prune(current);
      if (!entries.has(key) && entries.size >= maxEntries) {
        // Map keeps insertion order; drop the oldest entry.
        const oldest = entries.keys().next().value;
        if (oldest !== undefined) entries.delete(oldest);
      }
      entries.set(key, { bucket: current, value });
    },
    size() {
      return entries.size;
    },
  };
}
