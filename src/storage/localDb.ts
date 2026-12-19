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
  if (Array.isArray(stored) && stored.every((i) => i && typeof i.id === 'string' && typeof i.name === 'string')) {
    return stored;
  }
  const seeded = createSeedItems();
  writeJson(STORAGE_KEYS.items, seeded);
  return seeded;
}

export function saveItems(items: InventoryItem[]): boolean {
  return writeJson(STORAGE_KEYS.items, items);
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

function openReceiptDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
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
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadReceipts(): Promise<ParkedReceipt[]> {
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
      if (records.length > 0) {
        return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      }
      const seeded = createSeedReceipts();
      const marker = window.localStorage.getItem('orogo_clinic_v1_receipts_seeded');
      if (!marker) {
        await saveReceipts(seeded);
        try {
          window.localStorage.setItem('orogo_clinic_v1_receipts_seeded', '1');
        } catch {
          // Ignore quota errors on marker
        }
        return seeded;
      }
      return [];
    } catch {
      // Fall through to localStorage fallback
    }
  }

  const fallback = readJson<ParkedReceipt[]>(STORAGE_KEYS.receiptsFallback);
  if (Array.isArray(fallback)) {
    return fallback;
  }
  const seeded = createSeedReceipts();
  writeJson(STORAGE_KEYS.receiptsFallback, seeded);
  return seeded;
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
