export type TrackingUnit = 'box' | 'bottle' | 'pack' | 'strip' | 'piece';

export type ActiveTab = 'home' | 'receive' | 'shelf';

export type InfoModalTab = 'about' | 'faq' | 'terms' | 'contact';

export interface ExpiryBatch {
  id: string;
  quantity: number;
  optionalExpiry?: string; // "MM/YYYY" only when user opts in
}

export interface ShelfSection {
  id: string;
  name: string;
  order: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  sectionId: string;
  unit: TrackingUnit;
  quantity: number;
  minThreshold: number;
  barcodes: string[];
  iconId?: string;
  optionalExpiry?: string; // Earliest "MM/YYYY" across batches, or single optional expiry
  expiryBatches?: ExpiryBatch[]; // Optional lot breakdown for duplicate items with different expiries
  updatedAt: string; // ISO timestamp
  lastCheckedDate?: string; // local "YYYY-MM-DD"
}

export interface IncomingBatchEntry {
  itemId: string;
  quantityToAdd: number;
  optionalExpiry?: string;
}

export interface LoggedReceiptItem {
  itemId: string;
  name: string;
  unit: TrackingUnit;
  quantity: number;
  optionalExpiry?: string;
}

export interface ParkedReceipt {
  id: string;
  createdAt: string;
  imageDataUrl: string;
  thumbnailDataUrl?: string;
  label: string;
  status: 'pending' | 'logged';
  loggedAt?: string;
  loggedItems?: LoggedReceiptItem[];
}

export interface ClinicSettings {
  pinEnabled: boolean;
  pinCode: string;
  defaultMinThreshold: number;
  hasCompletedDemo: boolean;
  soundEnabled: boolean;
}

export interface UndoSnapshot {
  previousItems: InventoryItem[];
  previousReceipts?: ParkedReceipt[];
  message: string;
  expiresAt: number;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  clinic: string;
  sections: ShelfSection[];
  items: InventoryItem[];
  settings: ClinicSettings;
}

export interface StatusNotice {
  message: string;
  tone: 'ok' | 'low' | 'empty' | 'info';
  canUndo?: boolean;
}
