import type { TrackingUnit } from '../types/inventory';

export const SCAN_COOLDOWN_MS = 1000;
export const UNDO_TIMEOUT_MS = 5000;
export const NOTICE_TIMEOUT_MS = 3500;
export const DEFAULT_MIN_THRESHOLD = 2;
export const EXPIRING_SOON_MONTHS = 2;
export const DEFAULT_PIN = '1234';
export const MAX_RECEIPT_IMAGE_WIDTH = 1280;
export const RECEIPT_JPEG_QUALITY = 0.75;
export const BARCODE_SCAN_INTERVAL_MS = 250;
export const BACKUP_SCHEMA_VERSION = 1;

export const STORAGE_KEYS = {
  items: 'orogo_clinic_v1_items',
  sections: 'orogo_clinic_v1_sections',
  settings: 'orogo_clinic_v1_settings',
  receiptsFallback: 'orogo_clinic_v1_receipts_fallback',
  sessionUnlocked: 'orogo_clinic_v1_session_unlocked',
} as const;

export const INDEXED_DB_CONFIG = {
  name: 'orogo_clinic_media_v1',
  version: 1,
  storeName: 'parked_receipts',
} as const;

export const TRACKING_UNITS: { value: TrackingUnit; label: string; plural: string }[] = [
  { value: 'box', label: 'Box', plural: 'boxes' },
  { value: 'bottle', label: 'Bottle', plural: 'bottles' },
  { value: 'pack', label: 'Pack', plural: 'packs' },
  { value: 'strip', label: 'Strip', plural: 'strips' },
  { value: 'piece', label: 'Piece', plural: 'pieces' },
];

export const TEST_BARCODES = {
  surgicalGloves: '480001100101',
  betadine: '480001100103',
  unregistered: '480009999999',
} as const;

export const EXPIRY_MONTHS = [
  '01', '02', '03', '04', '05', '06',
  '07', '08', '09', '10', '11', '12',
] as const;

export const EXPIRY_YEARS = [
  '2026', '2027', '2028', '2029', '2030',
  '2031', '2032', '2033', '2034',
] as const;

export function formatUnitLabel(unit: TrackingUnit, quantity: number): string {
  const entry = TRACKING_UNITS.find((u) => u.value === unit);
  if (!entry) return quantity === 1 ? unit : `${unit}s`;
  return quantity === 1 ? entry.label.toLowerCase() : entry.plural;
}
