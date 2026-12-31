export type BasketItem = {
  clientKey: string;
  activityId: string;
  title: string;
  area: string;
  activityVersion: number;
  sessionId: string;
  startsAt: string;
  priceFils: number;
  policy: string;
};

export const BASKET_STORAGE_KEY = "360kids.basket.v1";
export const MAX_BASKET_ITEMS = 10;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Reads only non-PII activity/session selections from browser storage.
 * Child names, dates of birth, and child IDs are never stored here.
 */
export function readBasket(storage: StorageLike): BasketItem[] {
  try {
    const raw = storage.getItem(BASKET_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is BasketItem => {
        if (!item || typeof item !== "object") return false;
        const r = item as Record<string, unknown>;
        return (
          typeof r.clientKey === "string" &&
          typeof r.activityId === "string" &&
          typeof r.title === "string" &&
          typeof r.area === "string" &&
          typeof r.activityVersion === "number" &&
          Number.isInteger(r.activityVersion) &&
          r.activityVersion > 0 &&
          typeof r.sessionId === "string" &&
          typeof r.startsAt === "string" &&
          typeof r.priceFils === "number" &&
          Number.isInteger(r.priceFils) &&
          r.priceFils > 0 &&
          typeof r.policy === "string"
        );
      })
      .slice(0, MAX_BASKET_ITEMS)
      .map((item) => ({
        clientKey: item.clientKey,
        activityId: item.activityId,
        title: item.title,
        area: item.area,
        activityVersion: item.activityVersion,
        sessionId: item.sessionId,
        startsAt: item.startsAt,
        priceFils: item.priceFils,
        policy: item.policy,
      }));
  } catch {
    return [];
  }
}

export function addBasketItem(
  storage: StorageLike,
  item: Omit<BasketItem, "clientKey">,
): { items: BasketItem[]; status: "added" | "exists" | "full" } {
  const current = readBasket(storage);
  if (current.some((x) => x.sessionId === item.sessionId)) {
    return { items: current, status: "exists" };
  }
  if (current.length >= MAX_BASKET_ITEMS) {
    return { items: current, status: "full" };
  }
  const next: BasketItem[] = [
    ...current,
    {
      clientKey: `${item.activityId}:${item.sessionId}`.slice(0, 80),
      activityId: item.activityId,
      title: item.title,
      area: item.area,
      activityVersion: item.activityVersion,
      sessionId: item.sessionId,
      startsAt: item.startsAt,
      priceFils: item.priceFils,
      policy: item.policy,
    },
  ];
  try {
    storage.setItem(BASKET_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* Storage is optional. */
  }
  return { items: next, status: "added" };
}

export function removeBasketItem(storage: StorageLike, clientKey: string): BasketItem[] {
  const next = readBasket(storage).filter((x) => x.clientKey !== clientKey);
  try {
    if (next.length) storage.setItem(BASKET_STORAGE_KEY, JSON.stringify(next));
    else storage.removeItem(BASKET_STORAGE_KEY);
  } catch {
    /* Storage is optional. */
  }
  return next;
}

export function clearBasket(storage: StorageLike): void {
  try {
    storage.removeItem(BASKET_STORAGE_KEY);
  } catch {
    /* Storage is optional. */
  }
}
