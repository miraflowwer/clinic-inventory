import { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { TRACKING_UNITS } from '../../constants/config';
import { useClinic } from '../../context/ClinicContext';
import type { InventoryItem, TrackingUnit } from '../../types/inventory';
import { MOTION_DURATIONS } from '../../utils/motion';
import { BarcodeScanIcon } from '../icons/ClinicIcons';
import { BarcodeScannerPanel } from '../receive/BarcodeScannerPanel';
import { SlidingSegmentIndicator } from '../ui/SlidingSegmentIndicator';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

interface ItemFormSheetProps {
  open: boolean;
  editingItem: InventoryItem | null;
  onClose: () => void;
}

export function ItemFormSheet({ open, editingItem, onClose }: ItemFormSheetProps) {
  const { sections, settings, createItem, updateItem, deleteItem } = useClinic();

  const [name, setName] = useState('');
  const [sectionId, setSectionId] = useState<string>(sections[0]?.id ?? 'pharmacy');
  const [unit, setUnit] = useState<TrackingUnit>('box');
  const [quantity, setQuantity] = useState('0');
  const [minThreshold, setMinThreshold] = useState(String(settings.defaultMinThreshold));
  const [barcodes, setBarcodes] = useState<string[]>([]);
  const [removingBarcodes, setRemovingBarcodes] = useState<Set<string>>(new Set());
  const [manualBarcode, setManualBarcode] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const sectionGroupRef = useRef<HTMLDivElement | null>(null);
  const unitGroupRef = useRef<HTMLDivElement | null>(null);
  const cachedEditingRef = useRef<InventoryItem | null>(editingItem);

  if (open) {
    cachedEditingRef.current = editingItem;
  }
  const activeEditing = open ? editingItem : cachedEditingRef.current;
  const presence = useAnimatedPresence(open, MOTION_DURATIONS.sheetExit);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setName(editingItem.name);
      setSectionId(editingItem.sectionId);
      setUnit(editingItem.unit);
      setQuantity(String(editingItem.quantity));
      setMinThreshold(String(editingItem.minThreshold));
      setBarcodes(editingItem.barcodes);
    } else {
      setName('');
      setSectionId(sections[0]?.id ?? 'pharmacy');
      setUnit('box');
      setQuantity('0');
      setMinThreshold(String(settings.defaultMinThreshold));
      setBarcodes([]);
    }
    setRemovingBarcodes(new Set());
    setManualBarcode('');
    setScannerOpen(false);
    setConfirmDelete(false);
    setErrorText('');
  }, [editingItem, open, sections, settings.defaultMinThreshold]);

  if (!presence.shouldRender) return null;

  const sectionIndex = Math.max(0, sections.findIndex((s) => s.id === sectionId));
  const unitIndex = Math.max(0, TRACKING_UNITS.findIndex((u) => u.value === unit));

  const handleAddBarcode = (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setBarcodes((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setManualBarcode('');
    setScannerOpen(false);
  };

  const handleRemoveBarcode = (code: string) => {
    if (removingBarcodes.has(code)) return;
    setRemovingBarcodes((prev) => {
      const next = new Set(prev);
      next.add(code);
      return next;
    });
    window.setTimeout(() => {
      setBarcodes((prev) => prev.filter((b) => b !== code));
      setRemovingBarcodes((prev) => {
        const next = new Set(prev);
        next.delete(code);
        return next;
      });
    }, MOTION_DURATIONS.rowExit);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorText('Please enter an item name.');
      setShakeKey((k) => k + 1);
      return;
    }

    const parsedQty = Math.max(0, Math.round(Number(quantity) || 0));
    const parsedMin = Math.max(0, Math.round(Number(minThreshold) || 0));

    if (activeEditing) {
      updateItem(activeEditing.id, {
        name: name.trim(),
        sectionId,
        unit,
        quantity: parsedQty,
        minThreshold: parsedMin,
        barcodes,
      });
    } else {
      createItem({
        name: name.trim(),
        sectionId,
        unit,
        quantity: parsedQty,
        minThreshold: parsedMin,
        barcodes,
      });
    }
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center wide-short:items-center justify-center p-0 sm:p-4 wide-short:p-3 ${
        presence.isClosing ? 'animate-backdrop-exit' : 'animate-backdrop-fade'
      }`}
      style={{ backgroundColor: 'rgba(27, 42, 74, 0.42)' }}
      role="dialog"
      aria-modal="true"
      aria-label={activeEditing ? 'Edit clinic item' : 'Add new clinic item'}
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-[460px] wide-short:max-w-[620px] max-h-[92%] wide-short:max-h-[95%] flex flex-col rounded-t-3xl sm:rounded-2xl wide-short:rounded-2xl border shadow-xl overflow-hidden ${
          presence.isClosing ? 'animate-sheet-exit' : 'animate-sheet-enter'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 xshort:px-4 xshort:py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <h2
            className="type-heading font-extrabold"
            style={{ color: 'var(--text-primary)' }}
          >
            {activeEditing ? 'Edit item' : 'New item'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item form"
            className="min-w-[40px] min-h-[40px] xshort:min-w-[36px] xshort:min-h-[36px] -mr-2 flex items-center justify-center rounded-lg hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <X className="w-5 h-5 icon-x" />
          </button>
        </div>

        <form
          id="item-form-sheet"
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain clinic-scroll-fade px-5 py-4 xshort:px-4 xshort:py-3 space-y-4 xshort:space-y-3"
        >
          <div className="grid grid-cols-1 wide-short:grid-cols-2 gap-4 xshort:gap-3">
          {/* Field 1: Item name */}
          <div key={shakeKey} className={`space-y-1.5 ${errorText ? 'animate-pin-shake' : ''}`}>
            <label
              htmlFor="item-name-input"
              className="type-sm font-semibold block"
              style={{ color: 'var(--text-primary)' }}
            >
              Item name
            </label>
            <input
              id="item-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrorText('');
              }}
              placeholder="For example, Ibuprofen 400mg"
              className="w-full min-h-[46px] xshort:min-h-[40px] px-3.5 rounded-xl border type-body xshort:text-[14px] clinic-input"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: errorText ? 'var(--status-empty)' : 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
            {errorText && (
              <p className="type-sm font-medium animate-slide-down" style={{ color: 'var(--status-empty)' }}>
                {errorText}
              </p>
            )}
          </div>

          {/* Field 2: Shelf section */}
          <div className="space-y-1.5">
            <span
              className="type-sm font-semibold block"
              style={{ color: 'var(--text-primary)' }}
            >
              Shelf section
            </span>
            <div
              ref={sectionGroupRef}
              className="relative grid gap-1 p-1 rounded-xl"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                gridTemplateColumns: `repeat(${Math.min(sections.length, 3)}, minmax(0, 1fr))`,
              }}
              role="group"
              aria-label="Choose shelf section"
            >
              <SlidingSegmentIndicator
                activeIndex={sectionIndex}
                containerRef={sectionGroupRef}
                pillClassName="rounded-lg"
                pillStyle={{
                  backgroundColor: 'var(--accent-secondary)',
                  boxShadow: '0 2px 6px rgba(31, 78, 140, 0.2)',
                }}
              />
              {sections.map((section) => {
                const active = sectionId === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    data-segment-item="true"
                    onClick={() => setSectionId(section.id)}
                    className="relative z-10 min-h-[40px] px-2.5 rounded-lg type-sm font-semibold truncate clinic-transition-press cursor-pointer"
                    style={{
                      color: active ? '#FFFDF8' : 'var(--text-primary)',
                    }}
                  >
                    {section.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Field 3: Tracking unit */}
          <div className="space-y-1.5">
            <span
              className="type-sm font-semibold block"
              style={{ color: 'var(--text-primary)' }}
            >
              Tracking unit
            </span>
            <div
              ref={unitGroupRef}
              className="relative grid grid-cols-5 gap-1 p-1 rounded-xl"
              style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
              role="group"
              aria-label="Choose tracking unit"
            >
              <SlidingSegmentIndicator
                activeIndex={unitIndex}
                containerRef={unitGroupRef}
                pillClassName="rounded-lg"
                pillStyle={{
                  backgroundColor: 'var(--accent-secondary)',
                  boxShadow: '0 2px 6px rgba(31, 78, 140, 0.2)',
                }}
              />
              {TRACKING_UNITS.map((option) => {
                const active = unit === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    data-segment-item="true"
                    onClick={() => setUnit(option.value)}
                    className="relative z-10 min-h-[40px] xshort:min-h-[36px] px-0.5 rounded-lg text-[13px] min-[375px]:text-[14px] font-semibold truncate clinic-transition-press cursor-pointer"
                    style={{
                      color: active ? '#FFFDF8' : 'var(--text-primary)',
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Field 4: Current count + Alert below */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="item-count-input"
                className="type-sm font-semibold block"
                style={{ color: 'var(--text-primary)' }}
              >
                Current count
              </label>
              <input
                id="item-count-input"
                type="number"
                min={0}
                inputMode="numeric"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full min-h-[46px] xshort:min-h-[40px] px-3.5 rounded-xl border type-body font-bold tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-threshold-input"
                className="type-sm font-semibold block"
                style={{ color: 'var(--text-primary)' }}
              >
                Alert below
              </label>
              <input
                id="item-threshold-input"
                type="number"
                min={0}
                inputMode="numeric"
                value={minThreshold}
                onChange={(e) => setMinThreshold(e.target.value)}
                className="w-full min-h-[46px] xshort:min-h-[40px] px-3.5 rounded-xl border type-body font-bold tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>
          </div>

          {/* Optional barcode link */}
          <div
            className="pt-3 border-t space-y-2.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="type-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Linked barcodes ({barcodes.length})
                </p>
                <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                  Optional for camera box scanning
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen((prev) => !prev)}
                className="min-h-[40px] px-3 rounded-lg border type-sm font-semibold flex items-center gap-1.5 clinic-transition-press clinic-icon-lift cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--accent-secondary)',
                }}
              >
                <BarcodeScanIcon className="w-4 h-4 icon-barcode" />
                <span>{scannerOpen ? 'Hide camera' : 'Link barcode'}</span>
              </button>
            </div>

            {scannerOpen && (
              <BarcodeScannerPanel
                mode="link"
                onClose={() => setScannerOpen(false)}
                onBarcodeCaptured={handleAddBarcode}
              />
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={manualBarcode}
                onChange={(e) => setManualBarcode(e.target.value)}
                placeholder="Or type barcode number"
                aria-label="Manual barcode number"
                className="flex-1 min-h-[42px] px-3 rounded-lg border type-sm tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="button"
                onClick={() => handleAddBarcode(manualBarcode)}
                disabled={!manualBarcode.trim()}
                className="min-h-[42px] px-3.5 rounded-lg border type-sm font-semibold disabled:opacity-45 clinic-transition-press cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                Add
              </button>
            </div>

            {barcodes.length > 0 && (
              <div className="divide-y border-t border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                {barcodes.map((code) => {
                  const isExiting = removingBarcodes.has(code);
                  return (
                    <div
                      key={code}
                      className={`py-2 flex items-center justify-between gap-2 ${
                        isExiting ? 'animate-row-exit' : 'animate-row-enter'
                      }`}
                    >
                      <span className="type-sm font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                        {code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveBarcode(code)}
                        className="type-sm font-medium clinic-transition-press cursor-pointer"
                        style={{ color: 'var(--status-empty)' }}
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Delete action for existing items */}
          {activeEditing && (
            <div className="pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[42px] type-sm font-semibold flex items-center gap-1.5 clinic-trash-hover clinic-transition-press cursor-pointer"
                  style={{ color: 'var(--status-empty)' }}
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete item</span>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2 p-3 rounded-xl animate-card-pop" style={{ backgroundColor: 'var(--status-empty-tint)' }}>
                  <p className="type-sm font-semibold" style={{ color: 'var(--status-empty)' }}>
                    Remove this item?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        deleteItem(activeEditing.id);
                        onClose();
                      }}
                      className="min-h-[38px] px-3 rounded-lg type-sm font-semibold clinic-transition-press cursor-pointer"
                      style={{ backgroundColor: 'var(--status-empty)', color: '#FFFDF8' }}
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[38px] px-2.5 type-sm font-semibold clinic-transition-press cursor-pointer"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

        </form>

        <div
          className="px-5 py-3.5 xshort:px-4 xshort:py-2.5 border-t shrink-0 pb-safe sm:pb-3.5 xshort:pb-2.5"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <button
            type="submit"
            form="item-form-sheet"
            className="w-full min-h-[48px] xshort:min-h-[40px] px-4 py-3 xshort:py-2 rounded-xl font-semibold type-body xshort:text-[14px] clinic-cta cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--text-primary)',
            }}
          >
            {activeEditing ? 'Save changes' : 'Add item to shelf'}
          </button>
        </div>
      </div>
    </div>
  );
}
