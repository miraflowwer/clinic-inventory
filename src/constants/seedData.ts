import type {
  ClinicSettings,
  InventoryItem,
  ParkedReceipt,
  ShelfSection,
} from '../types/inventory';
import { DEFAULT_MIN_THRESHOLD, DEFAULT_PIN } from './config';

function buildSampleReceiptSvgDataUrl(): string {
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="820" viewBox="0 0 640 820">
  <rect width="640" height="820" fill="#ECE4D3"/>
  <g filter="url(#shadow)">
    <path d="M90 56 L550 56 L550 756 L532 742 L514 756 L496 742 L478 756 L460 742 L442 756 L424 742 L406 756 L388 742 L370 756 L352 742 L334 756 L316 742 L298 756 L280 742 L262 756 L244 742 L226 756 L208 742 L190 756 L172 742 L154 756 L136 742 L118 756 L100 742 L90 756 Z" fill="#FFFDF8" stroke="#D8CCB2" stroke-width="2"/>
  </g>
  <rect x="90" y="56" width="460" height="10" fill="#1F4E8C"/>
  <text x="320" y="114" text-anchor="middle" font-family="system-ui, sans-serif" font-size="24" font-weight="800" fill="#1B2A4A">SUGARTOWNE MED SUPPLY</text>
  <text x="320" y="142" text-anchor="middle" font-family="system-ui, sans-serif" font-size="15" fill="#526075">Delivery Slip #DS-2048</text>
  <text x="320" y="166" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="#526075">Morning Drop-off: 6:15 AM</text>
  <line x1="126" y1="194" x2="514" y2="194" stroke="#E2D6BC" stroke-width="2" stroke-dasharray="6 6"/>
  <text x="126" y="226" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#526075">SOLD TO</text>
  <text x="126" y="252" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="#1B2A4A">Orogo Surgical Medical Clinic</text>
  <text x="126" y="276" font-family="system-ui, sans-serif" font-size="15" fill="#526075">Receiving counter (Pharmacy and Surgical)</text>
  <line x1="126" y1="304" x2="514" y2="304" stroke="#1B2A4A" stroke-width="1.5"/>
  <text x="126" y="334" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#526075">QTY</text>
  <text x="206" y="334" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#526075">ITEM DESCRIPTION</text>
  <text x="514" y="334" text-anchor="end" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#526075">UNIT</text>
  <line x1="126" y1="348" x2="514" y2="348" stroke="#E2D6BC" stroke-width="1.5"/>
  <rect x="122" y="366" width="396" height="86" rx="8" fill="#FEF3D6" opacity="0.6"/>
  <text x="142" y="405" font-family="system-ui, sans-serif" font-size="24" font-weight="800" fill="#1B2A4A">4</text>
  <text x="206" y="402" font-family="system-ui, sans-serif" font-size="19" font-weight="700" fill="#1B2A4A">Surgical Gloves (Medium)</text>
  <text x="206" y="428" font-family="system-ui, sans-serif" font-size="14" fill="#526075">Code: 480001100101  Exp: 08/2028</text>
  <text x="506" y="405" text-anchor="end" font-family="system-ui, sans-serif" font-size="16" font-weight="600" fill="#1B2A4A">boxes</text>
  <rect x="122" y="472" width="396" height="86" rx="8" fill="#F0E6CE" opacity="0.55"/>
  <text x="142" y="511" font-family="system-ui, sans-serif" font-size="24" font-weight="800" fill="#1B2A4A">2</text>
  <text x="206" y="508" font-family="system-ui, sans-serif" font-size="19" font-weight="700" fill="#1B2A4A">Betadine Solution 60ml</text>
  <text x="206" y="534" font-family="system-ui, sans-serif" font-size="14" fill="#526075">Code: 480001100103  Exp: 11/2027</text>
  <text x="506" y="511" text-anchor="end" font-family="system-ui, sans-serif" font-size="16" font-weight="600" fill="#1B2A4A">bottles</text>
  <line x1="126" y1="590" x2="514" y2="590" stroke="#E2D6BC" stroke-width="2" stroke-dasharray="6 6"/>
  <text x="126" y="626" font-family="system-ui, sans-serif" font-size="16" font-weight="700" fill="#1B2A4A">Total line items: 2</text>
  <text x="514" y="626" text-anchor="end" font-family="system-ui, sans-serif" font-size="16" font-weight="700" fill="#1B2A4A">Total units: 6</text>
  <g transform="translate(126, 658)">
    <rect x="0" y="0" width="210" height="52" rx="6" fill="none" stroke="#246B47" stroke-width="2.5" stroke-dasharray="4 2"/>
    <text x="105" y="33" text-anchor="middle" font-family="system-ui, sans-serif" font-size="17" font-weight="800" fill="#246B47">RECEIVED AT DESK</text>
  </g>
  <text x="514" y="688" text-anchor="end" font-family="system-ui, sans-serif" font-size="14" fill="#526075">Checked by morning staff</text>
  <defs>
    <filter id="shadow" x="-5%" y="-2%" width="110%" height="108%">
      <feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#1B2A4A" flood-opacity="0.08"/>
    </filter>
  </defs>
</svg>`.trim();

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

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
  const soonExpiry = getOffsetExpiryString(1);
  return [
    {
      id: 'item-surgical-gloves-m',
      name: 'Surgical Gloves (Medium)',
      sectionId: 'surgical',
      unit: 'box',
      quantity: 0,
      minThreshold: 3,
      barcodes: ['480001100101'],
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
      updatedAt: nowIso,
    },
    {
      id: 'item-amoxicillin-500',
      name: 'Amoxicillin 500mg',
      sectionId: 'pharmacy',
      unit: 'box',
      quantity: 1,
      minThreshold: 3,
      barcodes: ['480001100201'],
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
      updatedAt: nowIso,
    },
    {
      id: 'item-paracetamol-500',
      name: 'Paracetamol 500mg',
      sectionId: 'pharmacy',
      unit: 'box',
      quantity: 6,
      minThreshold: 3,
      barcodes: ['480001100202'],
      optionalExpiry: soonExpiry,
      updatedAt: nowIso,
    },
    {
      id: 'item-betadine-60',
      name: 'Betadine Solution 60ml',
      sectionId: 'surgical',
      unit: 'bottle',
      quantity: 4,
      minThreshold: 2,
      barcodes: ['480001100103'],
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
      updatedAt: nowIso,
    },
  ];
}

export function createSeedReceipts(): ParkedReceipt[] {
  const now = Date.now();
  const earlierIso = new Date(now - 1000 * 60 * 60 * 24).toISOString();
  return [
    {
      id: 'receipt-seed-1',
      createdAt: new Date(now).toISOString(),
      imageDataUrl: buildSampleReceiptSvgDataUrl(),
      label: 'Sample delivery slip',
      status: 'pending',
    },
    {
      id: 'receipt-seed-2',
      createdAt: earlierIso,
      loggedAt: earlierIso,
      imageDataUrl: buildSampleReceiptSvgDataUrl(),
      label: 'Yesterday delivery',
      status: 'logged',
      loggedItems: [
        {
          itemId: 'item-surgical-gloves-m',
          name: 'Surgical Gloves (Medium)',
          unit: 'box',
          quantity: 4,
          optionalExpiry: '08/2028',
        },
        {
          itemId: 'item-betadine-60',
          name: 'Betadine Solution 60ml',
          unit: 'bottle',
          quantity: 2,
          optionalExpiry: '11/2027',
        },
      ],
    },
  ];
}
