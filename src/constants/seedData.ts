import slipSavedQuezonUrl from '../assets/slips/slip_saved_quezon.webp';
import slipSavedQuezonThumbUrl from '../assets/slips/slip_saved_quezon_thumb.webp';
import slipSavedSugartowneUrl from '../assets/slips/slip_saved_sugartowne.webp';
import slipSavedSugartowneThumbUrl from '../assets/slips/slip_saved_sugartowne_thumb.webp';
import slipSavedSurgicalUrl from '../assets/slips/slip_saved_surgical.webp';
import slipSavedSurgicalThumbUrl from '../assets/slips/slip_saved_surgical_thumb.webp';
import slipWaitQuezonUrl from '../assets/slips/slip_wait_quezon.webp';
import slipWaitQuezonThumbUrl from '../assets/slips/slip_wait_quezon_thumb.webp';
import slipWaitSugartowneUrl from '../assets/slips/slip_wait_sugartowne.webp';
import slipWaitSugartowneThumbUrl from '../assets/slips/slip_wait_sugartowne_thumb.webp';
import slipWaitSurgicalUrl from '../assets/slips/slip_wait_surgical.webp';
import slipWaitSurgicalThumbUrl from '../assets/slips/slip_wait_surgical_thumb.webp';
import type {
  ClinicSettings,
  InventoryItem,
  ParkedReceipt,
  ShelfSection,
} from '../types/inventory';
import { DEFAULT_MIN_THRESHOLD, DEFAULT_PIN } from './config';

export const DEFAULT_SECTIONS: ShelfSection[] = [
  { id: 'pharmacy', name: 'Pharmacy', order: 0 },
  { id: 'surgical', name: 'Surgical', order: 1 },
  { id: 'supplies', name: 'Supplies', order: 2 },
];

export const DEFAULT_SETTINGS: ClinicSettings = {
  pinEnabled: false,
  pinCode: DEFAULT_PIN,
  defaultMinThreshold: DEFAULT_MIN_THRESHOLD,
  hasCompletedDemo: false,
  soundEnabled: true,
};

function getOffsetExpiryString(monthsAhead: number): string {
  const date = new Date();
  date.setMonth(date.getMonth() + monthsAhead);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear());
  return `${mm}/${yyyy}`;
}

export function createSeedItems(): InventoryItem[] {
  const nowIso = new Date().toISOString();
  const expiredExpiry = getOffsetExpiryString(-1);
  const thisMonthExpiry = getOffsetExpiryString(0);
  const soonExpiry = getOffsetExpiryString(1);
  const twoMonthsExpiry = getOffsetExpiryString(2);
  const laterExpiry = getOffsetExpiryString(14);
  return [
    // Out of stock (5 items)
    {
      id: 'item-surgical-gloves-m',
      name: 'Surgical Gloves (Medium)',
      sectionId: 'surgical',
      unit: 'box',
      quantity: 0,
      minThreshold: 3,
      barcodes: ['480001100101'],
      iconId: 'gloves',
      updatedAt: nowIso,
    },
    {
      id: 'item-gauze-4x4',
      name: 'Sterile Gauze Pads 4x4',
      sectionId: 'surgical',
      unit: 'pack',
      quantity: 0,
      minThreshold: 4,
      barcodes: ['480001100102'],
      iconId: 'gauze',
      updatedAt: nowIso,
    },
    {
      id: 'item-cefalexin-500',
      name: 'Cefalexin 500mg',
      sectionId: 'pharmacy',
      unit: 'box',
      quantity: 0,
      minThreshold: 2,
      barcodes: ['480001100204'],
      iconId: 'tablet_strip',
      updatedAt: nowIso,
    },
    {
      id: 'item-face-masks',
      name: 'Disposable Face Masks',
      sectionId: 'supplies',
      unit: 'box',
      quantity: 0,
      minThreshold: 3,
      barcodes: ['480001100304'],
      iconId: 'face_mask',
      updatedAt: nowIso,
    },
    {
      id: 'item-iodine-swabs',
      name: 'Povidone-Iodine Swabs',
      sectionId: 'surgical',
      unit: 'pack',
      quantity: 0,
      minThreshold: 3,
      barcodes: ['480001100105'],
      iconId: 'swab_pack',
      updatedAt: nowIso,
    },

    // Running low (6 items)
    {
      id: 'item-amoxicillin-500',
      name: 'Amoxicillin 500mg',
      sectionId: 'pharmacy',
      unit: 'box',
      quantity: 1,
      minThreshold: 3,
      barcodes: ['480001100201'],
      iconId: 'tablet_strip',
      updatedAt: nowIso,
    },
    {
      id: 'item-alcohol-70',
      name: 'Alcohol 70% 500ml',
      sectionId: 'supplies',
      unit: 'bottle',
      quantity: 1,
      minThreshold: 3,
      barcodes: ['480001100301'],
      iconId: 'alcohol_spray',
      updatedAt: nowIso,
    },
    {
      id: 'item-suture-nylon-30',
      name: 'Suture Nylon 3-0',
      sectionId: 'surgical',
      unit: 'pack',
      quantity: 1,
      minThreshold: 3,
      barcodes: ['480001100106'],
      iconId: 'suture_pack',
      updatedAt: nowIso,
    },
    {
      id: 'item-ibuprofen-400',
      name: 'Ibuprofen 400mg',
      sectionId: 'pharmacy',
      unit: 'strip',
      quantity: 1,
      minThreshold: 4,
      barcodes: ['480001100205'],
      iconId: 'pill_bottle',
      updatedAt: nowIso,
    },
    {
      id: 'item-saline-500',
      name: 'Normal Saline 500ml',
      sectionId: 'supplies',
      unit: 'bottle',
      quantity: 1,
      minThreshold: 4,
      barcodes: ['480001100305'],
      iconId: 'saline_bag',
      updatedAt: nowIso,
    },
    {
      id: 'item-bandage-3in',
      name: 'Bandage Roll 3 inch',
      sectionId: 'surgical',
      unit: 'pack',
      quantity: 1,
      minThreshold: 3,
      barcodes: ['480001100107'],
      iconId: 'bandage_roll',
      updatedAt: nowIso,
    },

    // Expiring soon / expired (5 items — Paracetamol showcases multi-batch expiry breakdown)
    {
      id: 'item-paracetamol-500',
      name: 'Paracetamol 500mg',
      sectionId: 'pharmacy',
      unit: 'box',
      quantity: 6,
      minThreshold: 3,
      barcodes: ['480001100202'],
      iconId: 'tablet_strip',
      optionalExpiry: soonExpiry,
      expiryBatches: [
        { id: 'batch-para-1', quantity: 2, optionalExpiry: soonExpiry },
        { id: 'batch-para-2', quantity: 4, optionalExpiry: laterExpiry },
      ],
      updatedAt: nowIso,
    },
    {
      id: 'item-ors-sachets',
      name: 'Oral Rehydration Salts',
      sectionId: 'pharmacy',
      unit: 'pack',
      quantity: 5,
      minThreshold: 2,
      barcodes: ['480001100206'],
      iconId: 'ors_sachet',
      optionalExpiry: expiredExpiry,
      expiryBatches: [
        { id: 'batch-ors-1', quantity: 2, optionalExpiry: expiredExpiry },
        { id: 'batch-ors-2', quantity: 3, optionalExpiry: laterExpiry },
      ],
      updatedAt: nowIso,
    },
    {
      id: 'item-sanitizer-250',
      name: 'Hand Sanitizer Gel 250ml',
      sectionId: 'supplies',
      unit: 'bottle',
      quantity: 4,
      minThreshold: 2,
      barcodes: ['480001100306'],
      iconId: 'sanitizer_pump',
      optionalExpiry: thisMonthExpiry,
      updatedAt: nowIso,
    },
    {
      id: 'item-hydrocortisone-1',
      name: 'Hydrocortisone Cream 1%',
      sectionId: 'pharmacy',
      unit: 'piece',
      quantity: 3,
      minThreshold: 2,
      barcodes: ['480001100207'],
      iconId: 'cream_tube',
      optionalExpiry: soonExpiry,
      updatedAt: nowIso,
    },
    {
      id: 'item-lidocaine-2',
      name: 'Lidocaine 2% Vial',
      sectionId: 'surgical',
      unit: 'bottle',
      quantity: 3,
      minThreshold: 2,
      barcodes: ['480001100108'],
      iconId: 'vial',
      optionalExpiry: twoMonthsExpiry,
      updatedAt: nowIso,
    },

    // Well-stocked items (6 items)
    {
      id: 'item-betadine-60',
      name: 'Betadine Solution 60ml',
      sectionId: 'surgical',
      unit: 'bottle',
      quantity: 4,
      minThreshold: 2,
      barcodes: ['480001100103'],
      iconId: 'bottle',
      updatedAt: nowIso,
    },
    {
      id: 'item-syringes-3cc',
      name: 'Disposable Syringes 3cc',
      sectionId: 'surgical',
      unit: 'box',
      quantity: 5,
      minThreshold: 2,
      barcodes: ['480001100104'],
      iconId: 'syringe',
      updatedAt: nowIso,
    },
    {
      id: 'item-micropore-1in',
      name: 'Micropore Tape 1 inch',
      sectionId: 'supplies',
      unit: 'box',
      quantity: 3,
      minThreshold: 2,
      barcodes: ['480001100302'],
      iconId: 'bandage_roll',
      updatedAt: nowIso,
    },
    {
      id: 'item-mefenamic-500',
      name: 'Mefenamic Acid 500mg',
      sectionId: 'pharmacy',
      unit: 'box',
      quantity: 4,
      minThreshold: 2,
      barcodes: ['480001100203'],
      iconId: 'tablet_strip',
      updatedAt: nowIso,
    },
    {
      id: 'item-cotton-sterile',
      name: 'Cotton Balls Sterile',
      sectionId: 'supplies',
      unit: 'pack',
      quantity: 5,
      minThreshold: 2,
      barcodes: ['480001100303'],
      iconId: 'cotton_balls',
      updatedAt: nowIso,
    },
    {
      id: 'item-exam-gloves-s',
      name: 'Examination Gloves (Small)',
      sectionId: 'supplies',
      unit: 'box',
      quantity: 4,
      minThreshold: 2,
      barcodes: ['480001100307'],
      iconId: 'gloves',
      updatedAt: nowIso,
    },
  ];
}

export function createSeedReceipts(): ParkedReceipt[] {
  const now = Date.now();
  const min = 60 * 1000;
  const hour = 60 * min;
  const day = 24 * hour;

  return [
    // 3 Waiting receipts (photorealistic slips on clinic counters)
    {
      id: 'receipt-seed-wait-1',
      createdAt: new Date(now - 22 * min).toISOString(),
      imageDataUrl: slipWaitSugartowneUrl,
      thumbnailDataUrl: slipWaitSugartowneThumbUrl,
      label: 'Sugartowne Med #DS-2048',
      status: 'pending',
    },
    {
      id: 'receipt-seed-wait-2',
      createdAt: new Date(now - 1 * hour - 15 * min).toISOString(),
      imageDataUrl: slipWaitQuezonUrl,
      thumbnailDataUrl: slipWaitQuezonThumbUrl,
      label: 'Quezon Pharma #DR-1184',
      status: 'pending',
    },
    {
      id: 'receipt-seed-wait-3',
      createdAt: new Date(now - 2 * hour - 40 * min).toISOString(),
      imageDataUrl: slipWaitSurgicalUrl,
      thumbnailDataUrl: slipWaitSurgicalThumbUrl,
      label: 'Metro Surgical #SI-4412',
      status: 'pending',
    },

    // 3 Saved receipts (logged archive with photorealistic stamped slips)
    {
      id: 'receipt-seed-saved-1',
      createdAt: new Date(now - 1 * day).toISOString(),
      loggedAt: new Date(now - 1 * day + 35 * min).toISOString(),
      imageDataUrl: slipSavedSugartowneUrl,
      thumbnailDataUrl: slipSavedSugartowneThumbUrl,
      label: 'Sugartowne Med #DS-2019',
      status: 'logged',
      loggedItems: [
        {
          itemId: 'item-alcohol-70',
          name: 'Alcohol 70% 500ml',
          unit: 'bottle',
          quantity: 6,
          optionalExpiry: '09/2028',
        },
        {
          itemId: 'item-face-masks',
          name: 'Disposable Face Masks',
          unit: 'box',
          quantity: 5,
        },
        {
          itemId: 'item-micropore-1in',
          name: 'Micropore Tape 1 inch',
          unit: 'box',
          quantity: 4,
        },
      ],
    },
    {
      id: 'receipt-seed-saved-2',
      createdAt: new Date(now - 3 * day).toISOString(),
      loggedAt: new Date(now - 3 * day + 50 * min).toISOString(),
      imageDataUrl: slipSavedQuezonUrl,
      thumbnailDataUrl: slipSavedQuezonThumbUrl,
      label: 'Quezon Pharma #DR-1140',
      status: 'logged',
      loggedItems: [
        {
          itemId: 'item-amoxicillin-500',
          name: 'Amoxicillin 500mg',
          unit: 'box',
          quantity: 3,
          optionalExpiry: '04/2028',
        },
        {
          itemId: 'item-paracetamol-500',
          name: 'Paracetamol 500mg',
          unit: 'box',
          quantity: 5,
          optionalExpiry: '11/2027',
        },
        {
          itemId: 'item-ors-sachets',
          name: 'Oral Rehydration Salts',
          unit: 'pack',
          quantity: 4,
          optionalExpiry: '02/2028',
        },
      ],
    },
    {
      id: 'receipt-seed-saved-3',
      createdAt: new Date(now - 6 * day).toISOString(),
      loggedAt: new Date(now - 6 * day + 42 * min).toISOString(),
      imageDataUrl: slipSavedSurgicalUrl,
      thumbnailDataUrl: slipSavedSurgicalThumbUrl,
      label: 'Metro Surgical #SI-4380',
      status: 'logged',
      loggedItems: [
        {
          itemId: 'item-gauze-4x4',
          name: 'Sterile Gauze Pads 4x4',
          unit: 'pack',
          quantity: 6,
        },
        {
          itemId: 'item-syringes-3cc',
          name: 'Disposable Syringes 3cc',
          unit: 'box',
          quantity: 4,
          optionalExpiry: '07/2029',
        },
        {
          itemId: 'item-suture-nylon-30',
          name: 'Suture Nylon 3-0',
          unit: 'pack',
          quantity: 3,
          optionalExpiry: '05/2028',
        },
      ],
    },
  ];
}
