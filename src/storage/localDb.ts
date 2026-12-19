import { INDEXED_DB_CONFIG, STORAGE_KEYS } from '../constants/config';
import {
  DEFAULT_SECTIONS,
  DEFAULT_SETTINGS,
  createSeedItems,
  createSeedReceipts,
} from '../constants/seedData';
import type {
  ClinicSettings,
  InventoryItem,
  ParkedReceipt,
  ShelfSection,
} from '../types/inventory';

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadItems(): InventoryItem[] {
  const stored = readJson<InventoryItem[]>(STORAGE_KEYS.items);
  const seeded = createSeedItems();
  const expansionMarker = 'orogo_clinic_v1_seed_expanded_v2';
  const batchMarker = 'orogo_clinic_v3_icons_batches';
  if (Array.isArray(stored) && stored.every((i) => i && typeof i.id === 'string' && typeof i.name === 'string')) {
    let next = stored;
    let changed = false;
    try {
      if (!window.localStorage.getItem(expansionMarker)) {
        const existingIds = new Set(next.map((item) => item.id));
        const additions = seeded.filter((item) => !existingIds.has(item.id));
        window.localStorage.setItem(expansionMarker, '1');
        if (additions.length > 0) {
          next = [...next, ...additions];
          changed = true;
        }
      }
      if (!window.localStorage.getItem(batchMarker)) {
        const seedById = new Map(seeded.map((s) => [s.id, s]));
        next = next.map((item) => {
          const seed = seedById.get(item.id);
          if (!seed) return item;
          const updated: InventoryItem = { ...item };
          if (!updated.iconId && seed.iconId) {
            updated.iconId = seed.iconId;
            changed = true;
          }
          if (
            (!updated.expiryBatches || updated.expiryBatches.length === 0) &&
            seed.expiryBatches &&
            seed.expiryBatches.length > 0 &&
            updated.quantity === seed.quantity
          ) {
            updated.expiryBatches = seed.expiryBatches;
            updated.optionalExpiry = seed.optionalExpiry;
            changed = true;
          }
          return updated;
        });
        window.localStorage.setItem(batchMarker, '1');
      }
    } catch {
      // Ignore storage access issues
    }
    if (changed) {
      writeJson(STORAGE_KEYS.items, next);
    }
    return next;
  }
  try {
    window.localStorage.setItem(expansionMarker, '1');
    window.localStorage.setItem(batchMarker, '1');
  } catch {
    // Ignore storage access issues
  }
  writeJson(STORAGE_KEYS.items, seeded);
  return seeded;
}

let pendingItemsToSave: InventoryItem[] | null = null;
let saveItemsTimer: number | null = null;
const ITEMS_SAVE_DEBOUNCE_MS = 250;

export function flushPendingSaves(): void {
  if (saveItemsTimer !== null) {
    window.clearTimeout(saveItemsTimer);
    saveItemsTimer = null;
  }
  if (pendingItemsToSave !== null) {
    const snapshot = pendingItemsToSave;
    pendingItemsToSave = null;
    writeJson(STORAGE_KEYS.items, snapshot);
  }
}

export function scheduleSaveItems(items: InventoryItem[]): void {
  pendingItemsToSave = items;
  if (typeof window === 'undefined') {
    flushPendingSaves();
    return;
  }
  if (saveItemsTimer !== null) {
    window.clearTimeout(saveItemsTimer);
  }
  saveItemsTimer = window.setTimeout(() => {
    saveItemsTimer = null;
    if (pendingItemsToSave !== null) {
      const snapshot = pendingItemsToSave;
      pendingItemsToSave = null;
      writeJson(STORAGE_KEYS.items, snapshot);
    }
  }, ITEMS_SAVE_DEBOUNCE_MS);
}

export function saveItems(items: InventoryItem[]): boolean {
  if (saveItemsTimer !== null) {
    window.clearTimeout(saveItemsTimer);
    saveItemsTimer = null;
  }
  pendingItemsToSave = null;
  return writeJson(STORAGE_KEYS.items, items);
}

// Flush debounced edits immediately when switching apps, locking screen, or closing tab
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushPendingSaves);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      flushPendingSaves();
    }
  });
}

export function loadSections(): ShelfSection[] {
  const stored = readJson<ShelfSection[]>(STORAGE_KEYS.sections);
  if (Array.isArray(stored) && stored.length > 0 && stored.every((s) => s && typeof s.id === 'string')) {
    return stored.slice().sort((a, b) => a.order - b.order);
  }
  writeJson(STORAGE_KEYS.sections, DEFAULT_SECTIONS);
  return DEFAULT_SECTIONS;
}

export function saveSections(sections: ShelfSection[]): boolean {
  return writeJson(STORAGE_KEYS.sections, sections);
}

export function loadSettings(): ClinicSettings {
  const stored = readJson<Partial<ClinicSettings>>(STORAGE_KEYS.settings);
  if (stored && typeof stored === 'object') {
    return {
      pinEnabled: Boolean(stored.pinEnabled),
      pinCode:
        typeof stored.pinCode === 'string' && /^\d{4}$/.test(stored.pinCode)
          ? stored.pinCode
          : DEFAULT_SETTINGS.pinCode,
      defaultMinThreshold:
        typeof stored.defaultMinThreshold === 'number' && Number.isFinite(stored.defaultMinThreshold)
          ? Math.max(0, Math.round(stored.defaultMinThreshold))
          : DEFAULT_SETTINGS.defaultMinThreshold,
      hasCompletedDemo: Boolean(stored.hasCompletedDemo),
      soundEnabled: typeof stored.soundEnabled === 'boolean' ? stored.soundEnabled : true,
    };
  }
  writeJson(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export function saveSettings(settings: ClinicSettings): boolean {
  return writeJson(STORAGE_KEYS.settings, settings);
}

export function loadSessionUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(STORAGE_KEYS.sessionUnlocked) === '1';
  } catch {
    return false;
  }
}

export function saveSessionUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) {
      window.sessionStorage.setItem(STORAGE_KEYS.sessionUnlocked, '1');
    } else {
      window.sessionStorage.removeItem(STORAGE_KEYS.sessionUnlocked);
    }
  } catch {
    // Ignore storage restrictions
  }
}

let cachedDbPromise: Promise<IDBDatabase | null> | null = null;

function openReceiptDb(): Promise<IDBDatabase | null> {
  if (cachedDbPromise) return cachedDbPromise;

  cachedDbPromise = new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve(null);
      return;
    }
    try {
      const request = window.indexedDB.open(INDEXED_DB_CONFIG.name, INDEXED_DB_CONFIG.version);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(INDEXED_DB_CONFIG.storeName)) {
          db.createObjectStore(INDEXED_DB_CONFIG.storeName, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => {
          cachedDbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          cachedDbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        cachedDbPromise = null;
        resolve(null);
      };
      request.onblocked = () => {
        cachedDbPromise = null;
        resolve(null);
      };
    } catch {
      cachedDbPromise = null;
      resolve(null);
    }
  });

  return cachedDbPromise;
}

const RECEIPTS_V2_MARKER = 'orogo_clinic_v2_realistic_receipts_seeded';
const RECEIPTS_V3_WEBP_MARKER = 'orogo_clinic_v3_webp_receipts_migrated';

function refreshSeedReceiptMedia(
  existing: ParkedReceipt[],
  seeded: ParkedReceipt[]
): { next: ParkedReceipt[]; changed: boolean } {
  const seedById = new Map(seeded.map((s) => [s.id, s]));
  let changed = false;
  const next = existing.map((record) => {
    const seed = seedById.get(record.id);
    if (!seed) return record;
    if (
      record.imageDataUrl !== seed.imageDataUrl ||
      record.thumbnailDataUrl !== seed.thumbnailDataUrl
    ) {
      changed = true;
      return {
        ...record,
        imageDataUrl: seed.imageDataUrl,
        thumbnailDataUrl: seed.thumbnailDataUrl,
      };
    }
    return record;
  });
  return { next, changed };
}

export async function loadReceipts(): Promise<ParkedReceipt[]> {
  const seeded = createSeedReceipts();
  const db = await openReceiptDb();
  if (db) {
    try {
      const records = await new Promise<ParkedReceipt[]>((resolve, reject) => {
        const tx = db.transaction(INDEXED_DB_CONFIG.storeName, 'readonly');
        const store = tx.objectStore(INDEXED_DB_CONFIG.storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as ParkedReceipt[]) || []);
        req.onerror = () => reject(req.error);
      });
      const v2Done = window.localStorage.getItem(RECEIPTS_V2_MARKER);
      const v3Done = window.localStorage.getItem(RECEIPTS_V3_WEBP_MARKER);

      if (records.length > 0 && v2Done) {
        const sorted = records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        if (!v3Done) {
          const { next, changed } = refreshSeedReceiptMedia(sorted, seeded);
          if (changed) {
            for (const r of next) {
              if (r.id.startsWith('receipt-seed-')) {
                void putReceipt(r);
              }
            }
          }
          try {
            window.localStorage.setItem(RECEIPTS_V3_WEBP_MARKER, '1');
          } catch {
            // Ignore quota errors on marker
          }
          return next;
        }
        return sorted;
      }

      if (!v2Done) {
        const userCaptured = records.filter((r) => !r.id.startsWith('receipt-seed-'));
        const merged = [...userCaptured, ...seeded].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
        await saveReceipts(merged);
        try {
          window.localStorage.setItem(RECEIPTS_V2_MARKER, '1');
          window.localStorage.setItem(RECEIPTS_V3_WEBP_MARKER, '1');
        } catch {
          // Ignore quota errors on marker
        }
        return merged;
      }
      return [];
    } catch {
      // Fall through to localStorage fallback
    }
  }

  const fallback = readJson<ParkedReceipt[]>(STORAGE_KEYS.receiptsFallback);
  const v2Done = window.localStorage.getItem(RECEIPTS_V2_MARKER);
  const v3Done = window.localStorage.getItem(RECEIPTS_V3_WEBP_MARKER);
  if (Array.isArray(fallback) && v2Done) {
    if (!v3Done) {
      const { next, changed } = refreshSeedReceiptMedia(fallback, seeded);
      if (changed) {
        writeJson(STORAGE_KEYS.receiptsFallback, next);
      }
      try {
        window.localStorage.setItem(RECEIPTS_V3_WEBP_MARKER, '1');
      } catch {
        // Ignore storage issues
      }
      return next;
    }
    return fallback;
  }
  const userCaptured = Array.isArray(fallback)
    ? fallback.filter((r) => !r.id.startsWith('receipt-seed-'))
    : [];
  const merged = [...userCaptured, ...seeded];
  writeJson(STORAGE_KEYS.receiptsFallback, merged);
  try {
    window.localStorage.setItem(RECEIPTS_V2_MARKER, '1');
    window.localStorage.setItem(RECEIPTS_V3_WEBP_MARKER, '1');
  } catch {
    // Ignore storage issues
  }
  return merged;
}

export async function putReceipt(receipt: ParkedReceipt, allReceiptsFallback?: ParkedReceipt[]): Promise<boolean> {
  const db = await openReceiptDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(INDEXED_DB_CONFIG.storeName, 'readwrite');
        const store = tx.objectStore(INDEXED_DB_CONFIG.storeName);
        store.put(receipt);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch {
      // Fall through to localStorage fallback
    }
  }
  if (allReceiptsFallback) {
    return writeJson(STORAGE_KEYS.receiptsFallback, allReceiptsFallback);
  }
  const existing = readJson<ParkedReceipt[]>(STORAGE_KEYS.receiptsFallback) ?? [];
  const idx = existing.findIndex((r) => r.id === receipt.id);
  const next = idx >= 0 ? existing.map((r) => (r.id === receipt.id ? receipt : r)) : [receipt, ...existing];
  return writeJson(STORAGE_KEYS.receiptsFallback, next);
}

export async function deleteReceiptById(receiptId: string, allReceiptsFallback?: ParkedReceipt[]): Promise<boolean> {
  const db = await openReceiptDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(INDEXED_DB_CONFIG.storeName, 'readwrite');
        const store = tx.objectStore(INDEXED_DB_CONFIG.storeName);
        store.delete(receiptId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch {
      // Fall through to localStorage fallback
    }
  }
  if (allReceiptsFallback) {
    return writeJson(STORAGE_KEYS.receiptsFallback, allReceiptsFallback);
  }
  const existing = readJson<ParkedReceipt[]>(STORAGE_KEYS.receiptsFallback) ?? [];
  return writeJson(
    STORAGE_KEYS.receiptsFallback,
    existing.filter((r) => r.id !== receiptId)
  );
}

export async function saveReceipts(receipts: ParkedReceipt[]): Promise<boolean> {
  try {
    window.localStorage.setItem('orogo_clinic_v1_receipts_seeded', '1');
  } catch {
    // Ignore marker write failure
  }

  const db = await openReceiptDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(INDEXED_DB_CONFIG.storeName, 'readwrite');
        const store = tx.objectStore(INDEXED_DB_CONFIG.storeName);
        store.clear();
        for (const receipt of receipts) {
          store.put(receipt);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch {
      // Fall back to localStorage below
    }
  }

  return writeJson(STORAGE_KEYS.receiptsFallback, receipts);
}
