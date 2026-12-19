import { BACKUP_SCHEMA_VERSION, DEFAULT_MIN_THRESHOLD, DEFAULT_PIN } from '../constants/config';
import type {
  BackupPayload,
  ClinicSettings,
  InventoryItem,
  ShelfSection,
  TrackingUnit,
} from '../types/inventory';

const VALID_UNITS: Set<TrackingUnit> = new Set(['box', 'bottle', 'pack', 'strip', 'piece']);

export function buildBackupPayload(
  items: InventoryItem[],
  sections: ShelfSection[],
  settings: ClinicSettings,
  now: Date = new Date()
): BackupPayload {
  return {
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    clinic: 'Orogo Surgical Medical Clinic',
    sections,
    items,
    settings,
  };
}

export function buildBackupCsv(items: InventoryItem[], sections: ShelfSection[]): string {
  const sectionMap = new Map(sections.map((s) => [s.id, s.name]));
  const escapeCsv = (value: string | number | undefined): string => {
    const str = String(value ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    'Item Name',
    'Shelf Section',
    'Unit',
    'Current Count',
    'Alert Below',
    'Barcodes',
    'Optional Expiry',
    'Last Updated',
  ];

  const rows = items.map((item) => [
    escapeCsv(item.name),
    escapeCsv(sectionMap.get(item.sectionId) ?? item.sectionId),
    escapeCsv(item.unit),
    escapeCsv(item.quantity),
    escapeCsv(item.minThreshold),
    escapeCsv(item.barcodes.join('; ')),
    escapeCsv(item.optionalExpiry ?? ''),
    escapeCsv(item.updatedAt),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseBackupJson(rawText: string): {
  ok: true;
  payload: BackupPayload;
} | {
  ok: false;
  error: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'That file is not valid JSON backup data.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup file format is unrecognized.' };
  }

  const candidate = parsed as Record<string, unknown>;
  if (!Array.isArray(candidate.sections) || !Array.isArray(candidate.items)) {
    return { ok: false, error: 'Backup file is missing clinic sections or items.' };
  }

  const sections: ShelfSection[] = [];
  for (let i = 0; i < candidate.sections.length; i += 1) {
    const raw = candidate.sections[i] as Record<string, unknown>;
    if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string' || !raw.name.trim()) {
      return { ok: false, error: 'One of the shelf sections in this backup is invalid.' };
    }
    sections.push({
      id: raw.id.trim(),
      name: raw.name.trim(),
      order: typeof raw.order === 'number' && Number.isFinite(raw.order) ? raw.order : i,
    });
  }

  if (sections.length === 0) {
    return { ok: false, error: 'Backup must include at least one shelf section.' };
  }

  const validSectionIds = new Set(sections.map((s) => s.id));
  const fallbackSectionId = sections[0].id;
  const items: InventoryItem[] = [];

  for (const rawItem of candidate.items) {
    const raw = rawItem as Record<string, unknown>;
    if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string' || !raw.name.trim()) {
      return { ok: false, error: 'One of the inventory items in this backup is invalid.' };
    }
    const unitRaw = typeof raw.unit === 'string' ? raw.unit.toLowerCase() : 'box';
    const unit: TrackingUnit = VALID_UNITS.has(unitRaw as TrackingUnit)
      ? (unitRaw as TrackingUnit)
      : 'box';
    const sectionId =
      typeof raw.sectionId === 'string' && validSectionIds.has(raw.sectionId)
        ? raw.sectionId
        : fallbackSectionId;
    const quantity =
      typeof raw.quantity === 'number' && Number.isFinite(raw.quantity)
        ? Math.max(0, Math.round(raw.quantity))
        : 0;
    const minThreshold =
      typeof raw.minThreshold === 'number' && Number.isFinite(raw.minThreshold)
        ? Math.max(0, Math.round(raw.minThreshold))
        : DEFAULT_MIN_THRESHOLD;
    const barcodes = Array.isArray(raw.barcodes)
      ? raw.barcodes.filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
      : [];

    items.push({
      id: raw.id,
      name: raw.name.trim(),
      sectionId,
      unit,
      quantity,
      minThreshold,
      barcodes,
      optionalExpiry: typeof raw.optionalExpiry === 'string' && raw.optionalExpiry.trim()
        ? raw.optionalExpiry.trim()
        : undefined,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      lastCheckedDate: typeof raw.lastCheckedDate === 'string' ? raw.lastCheckedDate : undefined,
    });
  }

  const rawSettings = (candidate.settings ?? {}) as Record<string, unknown>;
  const settings: ClinicSettings = {
    pinEnabled: Boolean(rawSettings.pinEnabled),
    pinCode:
      typeof rawSettings.pinCode === 'string' && /^\d{4}$/.test(rawSettings.pinCode)
        ? rawSettings.pinCode
        : DEFAULT_PIN,
    defaultMinThreshold:
      typeof rawSettings.defaultMinThreshold === 'number' &&
      Number.isFinite(rawSettings.defaultMinThreshold)
        ? Math.max(0, Math.round(rawSettings.defaultMinThreshold))
        : DEFAULT_MIN_THRESHOLD,
    hasCompletedDemo: Boolean(rawSettings.hasCompletedDemo),
    soundEnabled: typeof rawSettings.soundEnabled === 'boolean' ? rawSettings.soundEnabled : true,
  };

  return {
    ok: true,
    payload: {
      version: typeof candidate.version === 'number' ? candidate.version : BACKUP_SCHEMA_VERSION,
      exportedAt:
        typeof candidate.exportedAt === 'string'
          ? candidate.exportedAt
          : new Date().toISOString(),
      clinic:
        typeof candidate.clinic === 'string'
          ? candidate.clinic
          : 'Orogo Surgical Medical Clinic',
      sections,
      items,
      settings,
    },
  };
}
