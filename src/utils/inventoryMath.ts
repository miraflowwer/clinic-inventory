import type {
  ActiveTab,
  IncomingBatchEntry,
  InventoryItem,
  LoggedReceiptItem,
  ParkedReceipt,
} from '../types/inventory';

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getStockLevel(item: InventoryItem): 'empty' | 'low' | 'ok' {
  if (item.quantity <= 0) return 'empty';
  if (item.quantity <= item.minThreshold) return 'low';
  return 'ok';
}

export function getRestockBuckets(items: InventoryItem[]): {
  outOfStock: InventoryItem[];
  runningLow: InventoryItem[];
} {
  const outOfStock: InventoryItem[] = [];
  const runningLow: InventoryItem[] = [];

  for (const item of items) {
    const level = getStockLevel(item);
    if (level === 'empty') {
      outOfStock.push(item);
    } else if (level === 'low') {
      runningLow.push(item);
    }
  }

  outOfStock.sort((a, b) => a.name.localeCompare(b.name));
  runningLow.sort((a, b) => a.name.localeCompare(b.name));
  return { outOfStock, runningLow };
}

export function findItemByBarcode(
  items: InventoryItem[],
  rawBarcode: string
): InventoryItem | undefined {
  const normalized = rawBarcode.trim();
  if (!normalized) return undefined;
  return items.find((item) =>
    item.barcodes.some((code) => code.trim() === normalized)
  );
}

export function upsertBatchEntry(
  batch: IncomingBatchEntry[],
  itemId: string,
  delta: number = 1
): IncomingBatchEntry[] {
  const existingIndex = batch.findIndex((entry) => entry.itemId === itemId);
  if (existingIndex === -1) {
    if (delta <= 0) return batch;
    return [...batch, { itemId, quantityToAdd: delta }];
  }

  const current = batch[existingIndex];
  const nextQty = current.quantityToAdd + delta;
  if (nextQty <= 0) {
    return batch.filter((entry) => entry.itemId !== itemId);
  }

  return batch.map((entry, idx) =>
    idx === existingIndex ? { ...entry, quantityToAdd: nextQty } : entry
  );
}

export function applyIncomingBatch(
  items: InventoryItem[],
  batch: IncomingBatchEntry[],
  now: Date = new Date()
): InventoryItem[] {
  if (batch.length === 0) return items;

  const byId = new Map(batch.map((entry) => [entry.itemId, entry]));
  const iso = now.toISOString();
  const today = getLocalDateString(now);

  return items.map((item) => {
    const entry = byId.get(item.id);
    if (!entry || entry.quantityToAdd <= 0) return item;
    return {
      ...item,
      quantity: Math.max(0, item.quantity + entry.quantityToAdd),
      optionalExpiry: entry.optionalExpiry ? entry.optionalExpiry : item.optionalExpiry,
      updatedAt: iso,
      lastCheckedDate: today,
    };
  });
}

export function updateItemQuantity(
  items: InventoryItem[],
  itemId: string,
  nextQuantity: number,
  now: Date = new Date()
): InventoryItem[] {
  const safeQty = Math.max(0, Math.round(nextQuantity));
  const iso = now.toISOString();
  const today = getLocalDateString(now);

  return items.map((item) => {
    if (item.id !== itemId) return item;
    return {
      ...item,
      quantity: safeQty,
      updatedAt: iso,
      lastCheckedDate: today,
    };
  });
}

export function linkBarcodeToItem(
  items: InventoryItem[],
  itemId: string,
  rawBarcode: string
): InventoryItem[] {
  const barcode = rawBarcode.trim();
  if (!barcode) return items;

  return items.map((item) => {
    if (item.id === itemId) {
      const exists = item.barcodes.includes(barcode);
      return exists ? item : { ...item, barcodes: [...item.barcodes, barcode] };
    }
    if (item.barcodes.includes(barcode)) {
      return { ...item, barcodes: item.barcodes.filter((b) => b !== barcode) };
    }
    return item;
  });
}

export function computeBatchTotalUnits(batch: IncomingBatchEntry[]): number {
  return batch.reduce((sum, entry) => sum + entry.quantityToAdd, 0);
}


export function buildLoggedReceiptItems(
  items: InventoryItem[],
  batch: IncomingBatchEntry[]
): LoggedReceiptItem[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const result: LoggedReceiptItem[] = [];
  for (const entry of batch) {
    if (entry.quantityToAdd <= 0) continue;
    const item = byId.get(entry.itemId);
    if (!item) continue;
    result.push({
      itemId: item.id,
      name: item.name,
      unit: item.unit,
      quantity: entry.quantityToAdd,
      optionalExpiry: entry.optionalExpiry,
    });
  }
  return result;
}

export function getReceiptTotalUnits(receipt: ParkedReceipt): number {
  if (!receipt.loggedItems || receipt.loggedItems.length === 0) return 0;
  return receipt.loggedItems.reduce((sum, entry) => sum + entry.quantity, 0);
}

const TAB_ORDER: Record<ActiveTab, number> = {
  home: 0,
  receive: 1,
  shelf: 2,
};

export function getTabSlideDirection(
  fromTab: ActiveTab,
  toTab: ActiveTab
): 'forward' | 'back' {
  return TAB_ORDER[toTab] >= TAB_ORDER[fromTab] ? 'forward' : 'back';
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export function parseOptionalExpiry(raw?: string): { year: number; month: number } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const mmYyyy = /^(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (mmYyyy) {
    const month = Number(mmYyyy[1]);
    const year = Number(mmYyyy[2]);
    if (month >= 1 && month <= 12) return { year, month };
    return null;
  }
  const yyyyMm = /^(\d{4})-(\d{1,2})$/.exec(trimmed);
  if (yyyyMm) {
    const year = Number(yyyyMm[1]);
    const month = Number(yyyyMm[2]);
    if (month >= 1 && month <= 12) return { year, month };
    return null;
  }
  return null;
}

export function formatExpiryShort(raw: string): string {
  const parsed = parseOptionalExpiry(raw);
  if (!parsed) return raw;
  return `${MONTH_NAMES_SHORT[parsed.month - 1]} ${parsed.year}`;
}

export function getExpiryStatus(
  raw: string | undefined,
  now: Date = new Date(),
  withinMonths: number = 2
): 'expired' | 'soon' | 'ok' | null {
  const parsed = parseOptionalExpiry(raw);
  if (!parsed) return null;
  const currentIndex = now.getFullYear() * 12 + now.getMonth();
  const targetIndex = parsed.year * 12 + (parsed.month - 1);
  const diffMonths = targetIndex - currentIndex;
  if (diffMonths < 0) return 'expired';
  if (diffMonths <= withinMonths) return 'soon';
  return 'ok';
}

export interface ExpiringItemEntry {
  item: InventoryItem;
  status: 'expired' | 'soon';
  label: string;
}

export function getExpiringSoonItems(
  items: InventoryItem[],
  now: Date = new Date(),
  withinMonths: number = 2
): ExpiringItemEntry[] {
  const matches: (ExpiringItemEntry & { sortKey: number })[] = [];
  for (const item of items) {
    if (!item.optionalExpiry) continue;
    const status = getExpiryStatus(item.optionalExpiry, now, withinMonths);
    if (status !== 'expired' && status !== 'soon') continue;
    const parsed = parseOptionalExpiry(item.optionalExpiry);
    if (!parsed) continue;
    matches.push({
      item,
      status,
      label: formatExpiryShort(item.optionalExpiry),
      sortKey: parsed.year * 12 + parsed.month,
    });
  }
  matches.sort((a, b) => a.sortKey - b.sortKey || a.item.name.localeCompare(b.item.name));
  return matches.map(({ item, status, label }) => ({ item, status, label }));
}
