import type { InventoryItem } from '../../types/inventory';

import barcodeScanImg from '../../assets/icons/barcode_scan.png';
import bottleImg from '../../assets/icons/bottle.png';
import clinicBuildingImg from '../../assets/icons/clinic_building.png';
import deliveryBoxImg from '../../assets/icons/delivery_box.png';
import gauzeImg from '../../assets/icons/gauze.png';
import glovesImg from '../../assets/icons/gloves.png';
import homeTabImg from '../../assets/icons/home_tab.png';
import medicineShelfImg from '../../assets/icons/medicine_shelf.png';
import receiptSlipImg from '../../assets/icons/receipt_slip.png';
import receiveTabImg from '../../assets/icons/receive_tab.png';
import shelfTabImg from '../../assets/icons/shelf_tab.png';
import supplyBoxImg from '../../assets/icons/supply_box.png';
import tabletStripImg from '../../assets/icons/tablet_strip.png';

interface IconProps {
  className?: string;
}

function PhotoIcon({ src, className }: { src: string; className: string }) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      referrerPolicy="no-referrer"
      className={`object-contain select-none pointer-events-none ${className}`}
    />
  );
}

export function ClinicBuildingIcon({ className = 'w-11 h-11' }: IconProps) {
  return <PhotoIcon src={clinicBuildingImg} className={className} />;
}

export function DeliveryBoxIcon({ className = 'w-11 h-11' }: IconProps) {
  return <PhotoIcon src={deliveryBoxImg} className={className} />;
}

export function MedicineShelfIcon({ className = 'w-11 h-11' }: IconProps) {
  return <PhotoIcon src={medicineShelfImg} className={className} />;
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
  item: Pick<InventoryItem, 'name' | 'unit'>;
  className?: string;
}) {
  const lower = item.name.toLowerCase();
  if (lower.includes('glove')) return <GlovesIcon className={className} />;
  if (lower.includes('gauze') || lower.includes('cotton') || lower.includes('tape')) {
    return <GauzeIcon className={className} />;
  }
  if (item.unit === 'bottle' || lower.includes('alcohol') || lower.includes('betadine')) {
    return <BottleIcon className={className} />;
  }
  if (
    item.unit === 'strip' ||
    lower.includes('amoxicillin') ||
    lower.includes('paracetamol') ||
    lower.includes('mefenamic')
  ) {
    return <TabletStripIcon className={className} />;
  }
  return <SupplyBoxIcon className={className} />;
}

export function BarcodeScanIcon({ className = 'w-5 h-5' }: IconProps) {
  return <PhotoIcon src={barcodeScanImg} className={`scale-110 ${className}`} />;
}

export function ReceiptSlipIcon({ className = 'w-5 h-5' }: IconProps) {
  return <PhotoIcon src={receiptSlipImg} className={`scale-110 ${className}`} />;
}

export function HomeTabIcon({
  className = 'w-6 h-6',
  active = false,
}: IconProps & { active?: boolean }) {
  return (
    <PhotoIcon
      src={homeTabImg}
      className={`scale-115 transition-opacity duration-300 ${
        active ? 'opacity-100 saturate-100' : 'opacity-70 saturate-[0.75]'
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
      className={`scale-115 transition-opacity duration-300 ${
        active ? 'opacity-100 saturate-100' : 'opacity-70 saturate-[0.75]'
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
      className={`scale-115 transition-opacity duration-300 ${
        active ? 'opacity-100 saturate-100' : 'opacity-70 saturate-[0.75]'
      } ${className}`}
    />
  );
}
