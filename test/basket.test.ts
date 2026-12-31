import test from "node:test";
import assert from "node:assert/strict";
import {
  BASKET_STORAGE_KEY,
  MAX_BASKET_ITEMS,
  addBasketItem,
  clearBasket,
  readBasket,
  removeBasketItem,
} from "../src/lib/basket";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

const sample = (i: number) => ({
  activityId: `00000000-0000-0000-0000-00000000000${i}`,
  title: `Activity ${i}`,
  area: "Dubai Marina",
  activityVersion: 1,
  sessionId: `10000000-0000-0000-0000-00000000000${i}`,
  startsAt: "2030-06-10T10:00:00.000Z",
  priceFils: 15000,
  policy: "Full refund 24h before start.",
});

test("basket stores zero child PII, deduplicates by session, and enforces max 10 items", () => {
  const storage = memoryStorage();
  const first = addBasketItem(storage, sample(1));
  assert.equal(first.status, "added");
  assert.equal(first.items.length, 1);

  const dup = addBasketItem(storage, sample(1));
  assert.equal(dup.status, "exists");
  assert.equal(dup.items.length, 1);

  // Stored JSON must never hold child names, DOBs, or child IDs
  const raw = storage.getItem(BASKET_STORAGE_KEY) ?? "";
  assert.ok(!raw.includes("childIds") && !raw.includes("birthDate") && !raw.includes("firstName"));

  for (let i = 2; i <= MAX_BASKET_ITEMS; i++) {
    assert.equal(addBasketItem(storage, sample(i)).status, "added");
  }
  assert.equal(addBasketItem(storage, sample(99)).status, "full");
  assert.equal(readBasket(storage).length, MAX_BASKET_ITEMS);

  const afterRemove = removeBasketItem(storage, first.items[0].clientKey);
  assert.equal(afterRemove.length, MAX_BASKET_ITEMS - 1);

  clearBasket(storage);
  assert.equal(readBasket(storage).length, 0);
});

test("readBasket tolerates malformed or corrupted storage cleanly", () => {
  const storage = memoryStorage();
  storage.setItem(BASKET_STORAGE_KEY, "{not-json");
  assert.deepEqual(readBasket(storage), []);
  storage.setItem(BASKET_STORAGE_KEY, JSON.stringify([{ bad: true }]));
  assert.deepEqual(readBasket(storage), []);
});
