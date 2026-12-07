import { expect, it } from "vitest";
import { createMinuteCache } from "@/lib/parser/cache";

it("returns a value only within the same minute bucket", () => {
  let now = 16 * 60_000; // exactly on a minute boundary
  const cache = createMinuteCache<number>({ now: () => now });
  cache.set("a", 1);

  expect(cache.get("a")).toBe(1);
  now += 59_999;
  expect(cache.get("a")).toBe(1);
  now += 1; // crosses into the next minute bucket
  expect(cache.get("a")).toBeNull();
});

it("caps the size and prunes expired entries when storing", () => {
  let now = 0;
  const cache = createMinuteCache<number>({ now: () => now, maxEntries: 2 });
  cache.set("a", 1);
  cache.set("b", 2);
  cache.set("c", 3); // evicts the oldest, "a"
  expect(cache.get("a")).toBeNull();
  expect(cache.size()).toBe(2);

  now += 60_000;
  cache.set("d", 4); // prunes b and c (old bucket), then stores d
  expect(cache.size()).toBe(1);
  expect(cache.get("d")).toBe(4);
});

it("overwrites the same key without growing", () => {
  const cache = createMinuteCache<number>({ now: () => 0, maxEntries: 2 });
  cache.set("a", 1);
  cache.set("a", 2);
  expect(cache.size()).toBe(1);
  expect(cache.get("a")).toBe(2);
});
