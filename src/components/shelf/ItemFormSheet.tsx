import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  EXPIRY_MONTHS,
  EXPIRY_YEARS,
  TRACKING_UNITS,
  formatUnitLabel,
} from '../../constants/config';
import { useClinic } from '../../context/ClinicContext';
import type { ExpiryBatch, InventoryItem, TrackingUnit } from '../../types/inventory';
import {
  findPotentialDuplicates,
  formatExpiryShort,
  sortExpiryBatches,
} from '../../utils/inventoryMath';
import { MOTION_DURATIONS } from '../../utils/motion';
import {
  BarcodeScanIcon,
  ItemSupplyIcon,
  SHELF_ICON_OPTIONS,
  suggestIconIdForItem,
} from '../icons/ClinicIcons';
import { SlidingSegmentIndicator } from '../ui/SlidingSegmentIndicator';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

const BarcodeScannerPanel = lazy(() =>
  import('../receive/BarcodeScannerPanel').then((m) => ({ default: m.BarcodeScannerPanel }))
);

interface ItemFormSheetProps {
  open: boolean;
  editingItem: InventoryItem | null;
  onClose: () => void;
}

type IconCategoryFilter = 'all' | 'medicine' | 'surgical' | 'supplies';

const WIZARD_STEPS = [
  { id: 0, label: 'Name' },
  { id: 1, label: 'Icon & shelf' },
  { id: 2, label: 'Count & expiry' },
  { id: 3, label: 'Review' },
] as const;

export function ItemFormSheet({ open, editingItem, onClose }: ItemFormSheetProps) {
  const {
    items,
    sections,
    settings,
    createItem,
    addExpiryBatchToItem,
    updateItem,
    deleteItem,
  } = useClinic();

  // Wizard state (for New item flow)
  const [step, setStep] = useState(0);
  const [mergeTargetId, setMergeTargetId] = useState<string | null>(null);

  // Item fields
  const [name, setName] = useState('');
  const [sectionId, setSectionId] = useState<string>(sections[0]?.id ?? 'pharmacy');
  const [unit, setUnit] = useState<TrackingUnit>('box');
  const [iconId, setIconId] = useState<string>('supply_box');
  const [iconTouched, setIconTouched] = useState(false);
  const [iconFilter, setIconFilter] = useState<IconCategoryFilter>('all');
  const [quantity, setQuantity] = useState('0');
  const [minThreshold, setMinThreshold] = useState(String(settings.defaultMinThreshold));
  const [expiryMonth, setExpiryMonth] = useState('');
  const [expiryYear, setExpiryYear] = useState('');
  const [barcodes, setBarcodes] = useState<string[]>([]);
  const [removingBarcodes, setRemovingBarcodes] = useState<Set<string>>(new Set());
  const [manualBarcode, setManualBarcode] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  // Edit mode inline batch adder
  const [editBatches, setEditBatches] = useState<ExpiryBatch[]>([]);
  const [showAddBatchRow, setShowAddBatchRow] = useState(false);
  const [newBatchQty, setNewBatchQty] = useState('1');
  const [newBatchMonth, setNewBatchMonth] = useState('');
  const [newBatchYear, setNewBatchYear] = useState('');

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
      setIconId(editingItem.iconId ?? suggestIconIdForItem(editingItem.name, editingItem.unit));
      setIconTouched(true);
      setQuantity(String(editingItem.quantity));
      setMinThreshold(String(editingItem.minThreshold));
      setBarcodes(editingItem.barcodes);
      const [m = '', y = ''] = (editingItem.optionalExpiry ?? '').split('/');
      setExpiryMonth(m);
      setExpiryYear(y);
      setEditBatches(
        editingItem.expiryBatches && editingItem.expiryBatches.length > 0
          ? sortExpiryBatches(editingItem.expiryBatches.map((b) => ({ ...b })))
          : editingItem.quantity > 0 && editingItem.optionalExpiry
            ? [
                {
                  id: `batch-init-${editingItem.id}`,
                  quantity: editingItem.quantity,
                  optionalExpiry: editingItem.optionalExpiry,
                },
              ]
            : []
      );
      setMergeTargetId(null);
      setStep(0);
    } else {
      setName('');
      setSectionId(sections[0]?.id ?? 'pharmacy');
      setUnit('box');
      setIconId('supply_box');
      setIconTouched(false);
      setQuantity('1');
      setMinThreshold(String(settings.defaultMinThreshold));
      setExpiryMonth('');
      setExpiryYear('');
      setBarcodes([]);
      setEditBatches([]);
      setMergeTargetId(null);
      setStep(0);
    }
    setIconFilter('all');
    setShowAddBatchRow(false);
    setNewBatchQty('1');
    setNewBatchMonth('');
    setNewBatchYear('');
    setRemovingBarcodes(new Set());
    setManualBarcode('');
    setScannerOpen(false);
    setConfirmDelete(false);
    setErrorText('');
  }, [editingItem, open, sections, settings.defaultMinThreshold]);

  // Auto-suggest best icon as user types a new item name unless they manually picked one
  useEffect(() => {
    if (activeEditing || iconTouched || mergeTargetId) return;
    setIconId(suggestIconIdForItem(name, unit));
  }, [activeEditing, iconTouched, mergeTargetId, name, unit]);

  const duplicateMatches = useMemo(() => {
    if (activeEditing) return [];
    return findPotentialDuplicates(items, name, barcodes);
  }, [activeEditing, barcodes, items, name]);

  const mergeTarget = useMemo(
    () => (mergeTargetId ? items.find((i) => i.id === mergeTargetId) ?? null : null),
    [items, mergeTargetId]
  );

  const recommendedIconId = useMemo(
    () => suggestIconIdForItem(name, unit),
    [name, unit]
  );

  const filteredIcons = useMemo(() => {
    if (iconFilter === 'all') return SHELF_ICON_OPTIONS;
    return SHELF_ICON_OPTIONS.filter((opt) => opt.category === iconFilter);
  }, [iconFilter]);

  if (!presence.shouldRender) return null;

  const sectionIndex = Math.max(0, sections.findIndex((s) => s.id === sectionId));
  const unitIndex = Math.max(0, TRACKING_UNITS.findIndex((u) => u.value === unit));
  const composedExpiry =
    expiryMonth && expiryYear ? `${expiryMonth}/${expiryYear}` : undefined;
  const parsedQty = Math.max(0, Math.round(Number(quantity) || 0));
  const parsedMin = Math.max(0, Math.round(Number(minThreshold) || 0));
  const activeSectionName =
    sections.find((s) => s.id === (mergeTarget?.sectionId ?? sectionId))?.name ?? 'Shelf';

  const handleSelectDuplicate = (match: InventoryItem) => {
    setMergeTargetId(match.id);
    setName(match.name);
    setSectionId(match.sectionId);
    setUnit(match.unit);
    setIconId(match.iconId ?? suggestIconIdForItem(match.name, match.unit));
    setQuantity('1');
    setExpiryMonth('');
    setExpiryYear('');
    setErrorText('');
    setStep(2); // Jump straight to Count & Expiry for the new batch
  };

  const handleClearMerge = () => {
    setMergeTargetId(null);
    setStep(0);
  };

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

  const handleAddInlineEditBatch = () => {
    const qty = Math.max(1, Math.round(Number(newBatchQty) || 0));
    const exp = newBatchMonth && newBatchYear ? `${newBatchMonth}/${newBatchYear}` : undefined;
    setEditBatches((prev) => {
      const next = [...prev];
      const existingIdx = next.findIndex((b) => (b.optionalExpiry ?? '') === (exp ?? ''));
      if (existingIdx >= 0) {
        next[existingIdx] = { ...next[existingIdx], quantity: next[existingIdx].quantity + qty };
      } else {
        next.push({
          id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          quantity: qty,
          optionalExpiry: exp,
        });
      }
      return sortExpiryBatches(next);
    });
    setNewBatchQty('1');
    setNewBatchMonth('');
    setNewBatchYear('');
    setShowAddBatchRow(false);
  };

  const handleRemoveEditBatch = (batchId: string) => {
    setEditBatches((prev) => prev.filter((b) => b.id !== batchId));
  };

  const handleNextStep = () => {
    if (step === 0 && !name.trim()) {
      setErrorText('Enter an item name to continue.');
      setShakeKey((k) => k + 1);
      return;
    }
    setErrorText('');
    if (step < WIZARD_STEPS.length - 1) {
      setStep((s) => s + 1);
    }
  };

  const handleBackStep = () => {
    setErrorText('');
    if (mergeTarget && step === 2) {
      setStep(0);
      return;
    }
    setStep((s) => Math.max(0, s - 1));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEditing && step < WIZARD_STEPS.length - 1) {
      handleNextStep();
      return;
    }

    if (!name.trim()) {
      setErrorText('Please enter an item name.');
      setShakeKey((k) => k + 1);
      return;
    }

    if (activeEditing) {
      const normalizedBatches =
        editBatches.length > 0
          ? sortExpiryBatches(editBatches.filter((b) => b.quantity > 0))
          : undefined;
      const derivedTotal = normalizedBatches
        ? normalizedBatches.reduce((sum, b) => sum + b.quantity, 0)
        : parsedQty;
      const earliest = normalizedBatches
        ? normalizedBatches.find((b) => b.optionalExpiry)?.optionalExpiry
        : composedExpiry;

      updateItem(activeEditing.id, {
        name: name.trim(),
        sectionId,
        unit,
        iconId,
        quantity: derivedTotal,
        minThreshold: parsedMin,
        barcodes,
        expiryBatches: normalizedBatches,
        optionalExpiry: earliest,
      });
      onClose();
      return;
    }

    if (mergeTarget) {
      const addCount = Math.max(1, parsedQty);
      addExpiryBatchToItem(mergeTarget.id, addCount, composedExpiry, barcodes);
      onClose();
      return;
    }

    createItem({
      name: name.trim(),
      sectionId,
      unit,
      iconId,
      quantity: parsedQty,
      minThreshold: parsedMin,
      barcodes,
      optionalExpiry: composedExpiry,
    });
    onClose();
  };

  const renderIconPicker = () => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="type-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          Shelf icon ({SHELF_ICON_OPTIONS.length})
        </span>
        <div
          className="inline-flex items-center gap-0.5 p-0.5 rounded-lg"
          style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          role="tablist"
          aria-label="Filter icons by type"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'medicine', label: 'Meds' },
              { id: 'surgical', label: 'Surgical' },
              { id: 'supplies', label: 'Supplies' },
            ] as const
          ).map((cat) => {
            const active = iconFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setIconFilter(cat.id)}
                className="min-h-[30px] px-2 rounded-md text-[12px] font-semibold clinic-transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--accent-secondary)' : 'var(--text-muted)',
                  boxShadow: active ? '0 1px 2px rgba(27,42,74,0.08)' : 'none',
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="grid grid-cols-5 sm:grid-cols-6 gap-2 max-h-[210px] overflow-y-auto overscroll-contain p-1 rounded-xl border"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {filteredIcons.map((option) => {
          const selected = iconId === option.id;
          const isSuggested = option.id === recommendedIconId && name.trim().length >= 2;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                setIconId(option.id);
                setIconTouched(true);
              }}
              aria-label={option.label}
              title={option.label}
              className="relative min-h-[56px] p-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 clinic-transition-press cursor-pointer"
              style={{
                backgroundColor: selected ? 'var(--bg-surface)' : 'rgba(255,253,248,0.55)',
                borderColor: selected
                  ? 'var(--accent-secondary)'
                  : isSuggested
                    ? 'var(--accent-primary)'
                    : 'transparent',
                boxShadow: selected ? '0 0 0 2px rgba(31, 78, 140, 0.2)' : 'none',
              }}
            >
              <img
                src={option.src}
                alt={option.label}
                width={32}
                height={32}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="w-8 h-8 object-contain select-none pointer-events-none"
              />
              <span
                className="text-[10px] leading-tight truncate w-full text-center font-medium"
                style={{ color: selected ? 'var(--accent-secondary)' : 'var(--text-muted)' }}
              >
                {option.label.split(' ')[0]}
              </span>
              {selected && (
                <span
                  className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: 'var(--accent-secondary)', color: '#FFFDF8' }}
                  aria-hidden="true"
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderSectionAndUnit = () => (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <span className="type-sm font-semibold block" style={{ color: 'var(--text-primary)' }}>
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

      <div className="space-y-1.5">
        <span className="type-sm font-semibold block" style={{ color: 'var(--text-primary)' }}>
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
    </div>
  );

  const renderBarcodeBlock = () => (
    <div className="space-y-2.5">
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
        <Suspense fallback={null}>
          <BarcodeScannerPanel
            mode="link"
            onClose={() => setScannerOpen(false)}
            onBarcodeCaptured={handleAddBarcode}
          />
        </Suspense>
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
  );

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center wide-short:items-center justify-center p-0 sm:p-4 wide-short:p-3 ${
        presence.isClosing ? 'animate-backdrop-exit' : 'animate-backdrop-fade'
      }`}
      style={{ backgroundColor: 'rgba(27, 42, 74, 0.44)' }}
      role="dialog"
      aria-modal="true"
      aria-label={activeEditing ? 'Edit clinic item' : 'Add new clinic item'}
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-[520px] wide-short:max-w-[660px] max-h-[92%] wide-short:max-h-[95%] flex flex-col rounded-t-3xl sm:rounded-2xl wide-short:rounded-2xl border shadow-xl overflow-hidden ${
          presence.isClosing ? 'animate-sheet-exit' : 'animate-sheet-enter'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-3.5 xshort:px-4 xshort:py-2.5 border-b shrink-0 space-y-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="type-heading font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>
                {activeEditing
                  ? 'Edit item'
                  : mergeTarget
                    ? 'Add expiry batch'
                    : 'New item'}
              </h2>
              {!activeEditing && (
                <p className="type-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  Step {step + 1} of {WIZARD_STEPS.length} · {WIZARD_STEPS[step].label}
                </p>
              )}
            </div>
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

          {/* 4-step progress strip for New Item Wizard */}
          {!activeEditing && (
            <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
              {WIZARD_STEPS.map((s) => {
                const isDone = s.id < step;
                const isCurrent = s.id === step;
                const skipped = Boolean(mergeTarget && s.id === 1);
                return (
                  <div
                    key={s.id}
                    className="h-1.5 rounded-full transition-colors duration-200"
                    style={{
                      backgroundColor: isCurrent
                        ? 'var(--accent-primary)'
                        : isDone || skipped
                          ? 'var(--accent-secondary)'
                          : 'var(--border-hairline)',
                      opacity: skipped ? 0.45 : 1,
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Body */}
        <form
          id="item-form-sheet"
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain clinic-scroll-fade px-5 py-4 xshort:px-4 xshort:py-3 space-y-4 xshort:space-y-3"
        >
          {activeEditing ? (
            /* Edit existing item view */
            <>
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <ItemSupplyIcon item={{ name, unit, iconId }} className="w-9 h-9" />
                </div>
                <div key={shakeKey} className={`flex-1 min-w-0 space-y-1 ${errorText ? 'animate-pin-shake' : ''}`}>
                  <label htmlFor="edit-item-name" className="type-sm font-semibold block" style={{ color: 'var(--text-primary)' }}>
                    Item name
                  </label>
                  <input
                    id="edit-item-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setErrorText('');
                    }}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border type-body clinic-input"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: errorText ? 'var(--status-empty)' : 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>

              {renderSectionAndUnit()}

              {renderIconPicker()}

              {/* Expiry batch breakdown for existing item */}
              <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-4 h-4" style={{ color: 'var(--accent-secondary)' }} />
                    <span className="type-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Expiry batches ({editBatches.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddBatchRow((v) => !v)}
                    className="min-h-[36px] px-2.5 rounded-lg border type-sm font-semibold inline-flex items-center gap-1 clinic-transition-press cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--accent-secondary)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add batch</span>
                  </button>
                </div>

                {editBatches.length > 0 ? (
                  <div className="divide-y border-t border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                    {editBatches.map((batch) => (
                      <div key={batch.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="text-[14px] tabular-nums" style={{ color: 'var(--text-primary)' }}>
                          <span className="font-bold">
                            {batch.quantity} {formatUnitLabel(unit, batch.quantity)}
                          </span>
                          <span className="mx-1.5" style={{ color: 'var(--border-hairline)' }}>·</span>
                          <span style={{ color: batch.optionalExpiry ? 'var(--status-low)' : 'var(--text-muted)' }}>
                            {batch.optionalExpiry ? `Exp ${formatExpiryShort(batch.optionalExpiry)}` : 'No expiry'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveEditBatch(batch.id)}
                          className="type-sm font-medium clinic-transition-press cursor-pointer"
                          style={{ color: 'var(--status-empty)' }}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                    Optional. Add batches only when boxes have different expiration dates.
                  </p>
                )}

                {showAddBatchRow && (
                  <div
                    className="p-3 rounded-xl border space-y-2 animate-slide-down"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        aria-label="New batch quantity"
                        value={newBatchQty}
                        onChange={(e) => setNewBatchQty(e.target.value)}
                        className="min-h-[40px] px-2.5 rounded-lg border type-sm font-bold tabular-nums"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <select
                        aria-label="Batch expiry month"
                        value={newBatchMonth}
                        onChange={(e) => setNewBatchMonth(e.target.value)}
                        className="min-h-[40px] px-2 rounded-lg border type-sm"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <option value="">Month</option>
                        {EXPIRY_MONTHS.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <select
                        aria-label="Batch expiry year"
                        value={newBatchYear}
                        onChange={(e) => setNewBatchYear(e.target.value)}
                        className="min-h-[40px] px-2 rounded-lg border type-sm"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <option value="">Year</option>
                        {EXPIRY_YEARS.map((y) => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddBatchRow(false)}
                        className="min-h-[36px] px-3 type-sm font-semibold cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleAddInlineEditBatch}
                        className="min-h-[36px] px-3.5 rounded-lg type-sm font-semibold clinic-cta cursor-pointer"
                        style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--text-primary)' }}
                      >
                        Add lot
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="edit-qty" className="type-sm font-semibold block" style={{ color: 'var(--text-primary)' }}>
                    {editBatches.length > 0 ? 'Total count (auto)' : 'Current count'}
                  </label>
                  <input
                    id="edit-qty"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    disabled={editBatches.length > 0}
                    value={
                      editBatches.length > 0
                        ? editBatches.reduce((sum, b) => sum + b.quantity, 0)
                        : quantity
                    }
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border type-body font-bold tabular-nums disabled:opacity-70"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-min" className="type-sm font-semibold block" style={{ color: 'var(--text-primary)' }}>
                    Alert below
                  </label>
                  <input
                    id="edit-min"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={minThreshold}
                    onChange={(e) => setMinThreshold(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border type-body font-bold tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>

              <div className="pt-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                {renderBarcodeBlock()}
              </div>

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
            </>
          ) : (
            /* 4-Step New Item Wizard */
            <>
              {step === 0 && (
                <div className="space-y-4 animate-slide-down">
                  <div key={shakeKey} className={`space-y-1.5 ${errorText ? 'animate-pin-shake' : ''}`}>
                    <label
                      htmlFor="wizard-item-name"
                      className="type-sm font-semibold block"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      What is on the shelf?
                    </label>
                    <input
                      id="wizard-item-name"
                      type="text"
                      autoFocus
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (mergeTargetId) setMergeTargetId(null);
                        setErrorText('');
                      }}
                      placeholder="Example: Paracetamol 500mg or Syringes 5cc"
                      className="w-full min-h-[48px] px-3.5 rounded-xl border type-body clinic-input"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: errorText ? 'var(--status-empty)' : 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    {errorText && (
                      <p className="type-sm font-medium" style={{ color: 'var(--status-empty)' }}>
                        {errorText}
                      </p>
                    )}
                    <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                      We check for matching shelf items automatically so expiry batches stay on one card.
                    </p>
                  </div>

                  {/* Automatic Duplicate Product Detection */}
                  {duplicateMatches.length > 0 && (
                    <div
                      className="rounded-xl border p-3.5 space-y-2.5 animate-card-pop"
                      style={{
                        backgroundColor: 'var(--status-low-tint)',
                        borderColor: 'rgba(154, 91, 0, 0.3)',
                      }}
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--status-low)' }} />
                        <div className="min-w-0">
                          <p className="type-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                            Already on your shelf
                          </p>
                          <p className="type-sm" style={{ color: 'var(--status-low)' }}>
                            Add the new expiry batch to the same item card instead of creating a duplicate.
                          </p>
                        </div>
                      </div>
                      <div className="space-y-2">
                        {duplicateMatches.slice(0, 3).map((match) => (
                          <div
                            key={match.id}
                            className="p-2.5 rounded-xl border flex items-center justify-between gap-2.5"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                            }}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ItemSupplyIcon item={match} className="w-8 h-8 shrink-0" />
                              <div className="min-w-0">
                                <p className="type-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                  {match.name}
                                </p>
                                <p className="text-[12px] tabular-nums truncate" style={{ color: 'var(--text-muted)' }}>
                                  {match.quantity} {formatUnitLabel(match.unit, match.quantity)}
                                  {match.optionalExpiry ? ` · Exp ${formatExpiryShort(match.optionalExpiry)}` : ''}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleSelectDuplicate(match)}
                              className="min-h-[38px] px-3 rounded-lg type-sm font-semibold whitespace-nowrap shrink-0 clinic-cta cursor-pointer"
                              style={{
                                backgroundColor: 'var(--accent-primary)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              Add batch
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4 animate-slide-down">
                  {renderIconPicker()}
                  {renderSectionAndUnit()}
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4 animate-slide-down">
                  {mergeTarget && (
                    <div
                      className="p-3 rounded-xl border flex items-center justify-between gap-3"
                      style={{
                        backgroundColor: 'var(--bg-surface-subtle)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ItemSupplyIcon item={mergeTarget} className="w-9 h-9 shrink-0" />
                        <div className="min-w-0">
                          <p className="type-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                            {mergeTarget.name}
                          </p>
                          <p className="text-[12px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            Currently {mergeTarget.quantity} {formatUnitLabel(mergeTarget.unit, mergeTarget.quantity)} on shelf
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearMerge}
                        className="type-sm font-semibold shrink-0 underline underline-offset-2 cursor-pointer"
                        style={{ color: 'var(--accent-secondary)' }}
                      >
                        Create new
                      </button>
                    </div>
                  )}

                  {mergeTarget && mergeTarget.expiryBatches && mergeTarget.expiryBatches.length > 0 && (
                    <div className="space-y-1">
                      <p className="type-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        Existing batches on card
                      </p>
                      <p className="type-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {mergeTarget.expiryBatches
                          .map(
                            (b) =>
                              `${b.quantity} ${formatUnitLabel(mergeTarget.unit, b.quantity)}${
                                b.optionalExpiry ? ` Exp ${formatExpiryShort(b.optionalExpiry)}` : ' (no expiry)'
                              }`
                          )
                          .join(' · ')}
                      </p>
                    </div>
                  )}

                  <div className={`grid gap-3 ${mergeTarget ? 'grid-cols-1' : 'grid-cols-2'}`}>
                    <div className="space-y-1.5">
                      <label htmlFor="wizard-qty" className="type-sm font-semibold block" style={{ color: 'var(--text-primary)' }}>
                        {mergeTarget
                          ? `Quantity to add (${formatUnitLabel(mergeTarget.unit, 2)})`
                          : `Starting count (${formatUnitLabel(unit, 2)})`}
                      </label>
                      <input
                        id="wizard-qty"
                        type="number"
                        min={mergeTarget ? 1 : 0}
                        inputMode="numeric"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        className="w-full min-h-[46px] px-3.5 rounded-xl border type-body font-bold tabular-nums"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </div>

                    {!mergeTarget && (
                      <div className="space-y-1.5">
                        <label htmlFor="wizard-threshold" className="type-sm font-semibold block" style={{ color: 'var(--text-primary)' }}>
                          Alert below
                        </label>
                        <input
                          id="wizard-threshold"
                          type="number"
                          min={0}
                          inputMode="numeric"
                          value={minThreshold}
                          onChange={(e) => setMinThreshold(e.target.value)}
                          className="w-full min-h-[46px] px-3.5 rounded-xl border type-body font-bold tabular-nums"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <span className="type-sm font-semibold block" style={{ color: 'var(--text-primary)' }}>
                      Expiration date (optional)
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <select
                        aria-label="Expiration month"
                        value={expiryMonth}
                        onChange={(e) => setExpiryMonth(e.target.value)}
                        className="min-h-[44px] px-3 rounded-xl border type-sm"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <option value="">Month (optional)</option>
                        {EXPIRY_MONTHS.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <select
                        aria-label="Expiration year"
                        value={expiryYear}
                        onChange={(e) => setExpiryYear(e.target.value)}
                        className="min-h-[44px] px-3 rounded-xl border type-sm"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <option value="">Year (optional)</option>
                        {EXPIRY_YEARS.map((y) => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>
                    <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                      Leave blank if you prefer to check expiration dates physically on the shelf.
                    </p>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4 animate-slide-down">
                  {/* Live Shelf Card Preview */}
                  <div
                    className="p-3.5 rounded-xl border space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <p className="text-[12px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      {mergeTarget ? 'Updated shelf card preview' : 'New shelf card preview'}
                    </p>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ItemSupplyIcon
                          item={{
                            name: mergeTarget?.name ?? name,
                            unit: mergeTarget?.unit ?? unit,
                            iconId: mergeTarget?.iconId ?? iconId,
                          }}
                          className="w-10 h-10 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="type-body font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                            {mergeTarget?.name ?? name}
                          </p>
                          <p className="type-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            {activeSectionName} · {formatUnitLabel(mergeTarget?.unit ?? unit, 2)}
                            {composedExpiry ? ` · New lot Exp ${formatExpiryShort(composedExpiry)}` : ''}
                          </p>
                        </div>
                      </div>
                      <span
                        className="font-display text-[20px] font-extrabold tabular-nums shrink-0"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {mergeTarget ? mergeTarget.quantity + Math.max(1, parsedQty) : parsedQty}
                      </span>
                    </div>
                  </div>

                  {renderBarcodeBlock()}
                </div>
              )}
            </>
          )}
        </form>

        {/* Footer */}
        <div
          className="px-5 py-3.5 xshort:px-4 xshort:py-2.5 border-t shrink-0 pb-safe sm:pb-3.5 xshort:pb-2.5"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {activeEditing ? (
            <button
              type="submit"
              form="item-form-sheet"
              className="w-full min-h-[48px] xshort:min-h-[40px] px-4 py-3 xshort:py-2 rounded-xl font-semibold type-body xshort:text-[14px] clinic-cta cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--text-primary)',
              }}
            >
              Save changes
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              {step > 0 && (
                <button
                  type="button"
                  onClick={handleBackStep}
                  className="min-h-[46px] xshort:min-h-[40px] px-3.5 rounded-xl border type-sm font-semibold inline-flex items-center gap-1 clinic-transition-press cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              )}

              {step < WIZARD_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="flex-1 min-h-[46px] xshort:min-h-[40px] px-4 rounded-xl type-body xshort:text-[14px] font-semibold inline-flex items-center justify-center gap-1 clinic-cta cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  form="item-form-sheet"
                  className="flex-1 min-h-[48px] xshort:min-h-[40px] px-4 rounded-xl font-semibold type-body xshort:text-[14px] clinic-cta cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {mergeTarget
                    ? `Add batch (+${Math.max(1, parsedQty)} ${formatUnitLabel(mergeTarget.unit, Math.max(1, parsedQty))})`
                    : 'Add item to shelf'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
