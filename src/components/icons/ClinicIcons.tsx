import type { InventoryItem } from '../../types/inventory';

import alcoholSprayImg from '../../assets/icons/alcohol_spray.webp';
import bandageRollImg from '../../assets/icons/bandage_roll.webp';
import barcodeScanImg from '../../assets/icons/barcode_scan.webp';
import bottleImg from '../../assets/icons/bottle.webp';
import bpCuffImg from '../../assets/icons/bp_cuff.webp';
import clinicBuildingImg from '../../assets/icons/clinic_building.webp';
import cottonBallsImg from '../../assets/icons/cotton_balls.webp';
import deliveryBoxImg from '../../assets/icons/delivery_box.webp';
import dropperBottleImg from '../../assets/icons/dropper_bottle.webp';
import faceMaskImg from '../../assets/icons/face_mask.webp';
import gauzeImg from '../../assets/icons/gauze.webp';
import glovesImg from '../../assets/icons/gloves.webp';
import homeTabImg from '../../assets/icons/home_tab.webp';
import medicineShelfImg from '../../assets/icons/medicine_shelf.webp';
import orsSachetImg from '../../assets/icons/ors_sachet.webp';
import pillBottleImg from '../../assets/icons/pill_bottle.webp';
import receiptSlipImg from '../../assets/icons/receipt_slip.webp';
import receiveTabImg from '../../assets/icons/receive_tab.webp';
import salineBagImg from '../../assets/icons/saline_bag.webp';
import sanitizerPumpImg from '../../assets/icons/sanitizer_pump.webp';
import scissorsImg from '../../assets/icons/scissors.webp';
import shelfTabImg from '../../assets/icons/shelf_tab.webp';
import stethoscopeImg from '../../assets/icons/stethoscope.webp';
import supplyBoxImg from '../../assets/icons/supply_box.webp';
import suturePackImg from '../../assets/icons/suture_pack.webp';
import swabPackImg from '../../assets/icons/swab_pack.webp';
import syringeImg from '../../assets/icons/syringe.webp';
import tabletStripImg from '../../assets/icons/tablet_strip.webp';
import thermometerImg from '../../assets/icons/thermometer.webp';
import creamTubeImg from '../../assets/icons/cream_tube.webp';
import vialImg from '../../assets/icons/vial.webp';

export interface ShelfIconOption {
  id: string;
  label: string;
  category: 'medicine' | 'surgical' | 'supplies';
  src: string;
  keywords: string[];
}

export const SHELF_ICON_OPTIONS: ShelfIconOption[] = [
  { id: 'tablet_strip', label: 'Tablet strip', category: 'medicine', src: tabletStripImg, keywords: ['tablet', 'capsule', 'paracetamol', 'amoxicillin', 'cefalexin', 'ibuprofen', 'mefenamic', 'pill', 'med'] },
  { id: 'pill_bottle', label: 'Pill bottle', category: 'medicine', src: pillBottleImg, keywords: ['vitamin', 'capsule', 'bottle', 'prescription', 'syrup'] },
  { id: 'bottle', label: 'Solution bottle', category: 'medicine', src: bottleImg, keywords: ['betadine', 'solution', 'liquid', 'povidone', 'hydrogen'] },
  { id: 'dropper_bottle', label: 'Dropper', category: 'medicine', src: dropperBottleImg, keywords: ['drop', 'eye', 'ear', 'serum', 'tincture'] },
  { id: 'vial', label: 'Vial / ampoule', category: 'medicine', src: vialImg, keywords: ['vial', 'lidocaine', 'vaccine', 'ampoule', 'inject'] },
  { id: 'ors_sachet', label: 'Sachet / ORS', category: 'medicine', src: orsSachetImg, keywords: ['ors', 'sachet', 'salt', 'rehydration', 'powder'] },
  { id: 'cream_tube', label: 'Cream tube', category: 'medicine', src: creamTubeImg, keywords: ['cream', 'ointment', 'gel', 'hydrocortisone', 'balm', 'topical'] },
  { id: 'syringe', label: 'Syringe', category: 'surgical', src: syringeImg, keywords: ['syringe', 'needle', '3cc', '5cc', 'injection'] },
  { id: 'gloves', label: 'Gloves', category: 'surgical', src: glovesImg, keywords: ['glove', 'latex', 'nitrile', 'exam'] },
  { id: 'suture_pack', label: 'Suture pack', category: 'surgical', src: suturePackImg, keywords: ['suture', 'nylon', 'silk', 'stitch', 'catgut'] },
  { id: 'scissors', label: 'Scissors', category: 'surgical', src: scissorsImg, keywords: ['scissor', 'forcep', 'clamp', 'tool', 'shears', 'surgical'] },
  { id: 'gauze', label: 'Gauze pads', category: 'surgical', src: gauzeImg, keywords: ['gauze', 'pad', 'dressing', 'sterile', '4x4'] },
  { id: 'bandage_roll', label: 'Bandage roll', category: 'surgical', src: bandageRollImg, keywords: ['bandage', 'roll', 'elastic', 'wrap', 'tape', 'micropore'] },
  { id: 'swab_pack', label: 'Swab pack', category: 'surgical', src: swabPackImg, keywords: ['swab', 'iodine', 'prep', 'wipe'] },
  { id: 'saline_bag', label: 'Saline bag', category: 'surgical', src: salineBagImg, keywords: ['saline', 'iv', 'drip', 'normal', 'fluid', 'bag'] },
  { id: 'face_mask', label: 'Face mask', category: 'supplies', src: faceMaskImg, keywords: ['mask', 'surgical mask', 'n95', 'face', 'ppe'] },
  { id: 'alcohol_spray', label: 'Alcohol spray', category: 'supplies', src: alcoholSprayImg, keywords: ['alcohol', 'spray', 'isopropyl', 'disinfect', '70%'] },
  { id: 'sanitizer_pump', label: 'Sanitizer pump', category: 'supplies', src: sanitizerPumpImg, keywords: ['sanitizer', 'soap', 'pump', 'wash', 'hand'] },
  { id: 'cotton_balls', label: 'Cotton balls', category: 'supplies', src: cottonBallsImg, keywords: ['cotton', 'ball', 'fluff'] },
  { id: 'thermometer', label: 'Thermometer', category: 'supplies', src: thermometerImg, keywords: ['thermometer', 'temp', 'fever', 'digital'] },
  { id: 'stethoscope', label: 'Stethoscope', category: 'supplies', src: stethoscopeImg, keywords: ['stethoscope', 'scope', 'listen', 'heart'] },
  { id: 'bp_cuff', label: 'BP cuff', category: 'supplies', src: bpCuffImg, keywords: ['bp', 'blood pressure', 'cuff', 'sphygmo', 'monitor'] },
  { id: 'supply_box', label: 'Supply box', category: 'supplies', src: supplyBoxImg, keywords: ['box', 'kit', 'pack', 'supply', 'carton'] },
];

const ICON_BY_ID = new Map(SHELF_ICON_OPTIONS.map((opt) => [opt.id, opt.src]));

export function suggestIconIdForItem(name: string, unit?: InventoryItem['unit']): string {
  const lower = name.toLowerCase();
  for (const option of SHELF_ICON_OPTIONS) {
    if (option.keywords.some((kw) => lower.includes(kw))) {
      return option.id;
    }
  }
  if (unit === 'bottle') return 'bottle';
  if (unit === 'strip') return 'tablet_strip';
  if (unit === 'pack') return 'gauze';
  return 'supply_box';
}

export function getShelfIconSrc(
  item: Pick<InventoryItem, 'name' | 'unit' | 'iconId'>
): string {
  if (item.iconId && ICON_BY_ID.has(item.iconId)) {
    return ICON_BY_ID.get(item.iconId)!;
  }
  return ICON_BY_ID.get(suggestIconIdForItem(item.name, item.unit)) ?? supplyBoxImg;
}

interface IconProps {
  className?: string;
}

function PhotoIcon({
  src,
  className,
  loading = 'lazy',
}: {
  src: string;
  className: string;
  loading?: 'lazy' | 'eager';
}) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      className={`object-contain select-none pointer-events-none ${className}`}
    />
  );
}

export function ClinicBuildingIcon({ className = 'w-11 h-11' }: IconProps) {
  return <PhotoIcon src={clinicBuildingImg} className={className} loading="eager" />;
}

export function DeliveryBoxIcon({ className = 'w-11 h-11' }: IconProps) {
  return <PhotoIcon src={deliveryBoxImg} className={className} loading="eager" />;
}

export function MedicineShelfIcon({ className = 'w-11 h-11' }: IconProps) {
  return <PhotoIcon src={medicineShelfImg} className={className} loading="eager" />;
}

export function GlovesIcon({ className = 'w-8 h-8' }: IconProps) {
  return <PhotoIcon src={glovesImg} className={className} />;
}

export function BottleIcon({ className = 'w-8 h-8' }: IconProps) {
  return <PhotoIcon src={bottleImg} className={className} />;
}

export function TabletStripIcon({ className = 'w-8 h-8' }: IconProps) {
  return <PhotoIcon src={tabletStripImg} className={className} />;
}

export function GauzeIcon({ className = 'w-8 h-8' }: IconProps) {
  return <PhotoIcon src={gauzeImg} className={className} />;
}

export function SupplyBoxIcon({ className = 'w-8 h-8' }: IconProps) {
  return <PhotoIcon src={supplyBoxImg} className={className} />;
}

export function ItemSupplyIcon({
  item,
  className = 'w-8 h-8',
}: {
  item: Pick<InventoryItem, 'name' | 'unit' | 'iconId'>;
  className?: string;
}) {
  return <PhotoIcon src={getShelfIconSrc(item)} className={className} />;
}

export function BarcodeScanIcon({ className = 'w-5 h-5' }: IconProps) {
  return <PhotoIcon src={barcodeScanImg} className={`scale-110 ${className}`} loading="eager" />;
}

export function ReceiptSlipIcon({ className = 'w-5 h-5' }: IconProps) {
  return <PhotoIcon src={receiptSlipImg} className={`scale-110 ${className}`} loading="eager" />;
}

export function HomeTabIcon({
  className = 'w-6 h-6',
  active = false,
}: IconProps & { active?: boolean }) {
  return (
    <PhotoIcon
      src={homeTabImg}
      className={`transition-[filter,transform] duration-300 ${
        active
          ? 'scale-[1.18] saturate-100 brightness-100'
          : 'scale-105 saturate-[0.6] brightness-95'
      } ${className}`}
    />
  );
}

export function ReceiveTabIcon({
  className = 'w-6 h-6',
  active = false,
}: IconProps & { active?: boolean }) {
  return (
    <PhotoIcon
      src={receiveTabImg}
      className={`transition-[filter,transform] duration-300 ${
        active
          ? 'scale-[1.18] saturate-100 brightness-100'
          : 'scale-105 saturate-[0.6] brightness-95'
      } ${className}`}
    />
  );
}

export function ShelfTabIcon({
  className = 'w-6 h-6',
  active = false,
}: IconProps & { active?: boolean }) {
  return (
    <PhotoIcon
      src={shelfTabImg}
      className={`transition-[filter,transform] duration-300 ${
        active
          ? 'scale-[1.18] saturate-100 brightness-100'
          : 'scale-105 saturate-[0.6] brightness-95'
      } ${className}`}
    />
  );
}
