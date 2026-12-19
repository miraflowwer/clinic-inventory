import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Minus, Plus, Search, Trash2 } from 'lucide-react';
import {
  EXPIRY_MONTHS,
  EXPIRY_YEARS,
  formatUnitLabel,
} from '../../constants/config';
import {
  useClinicActions,
  useClinicData,
  useClinicReceipts,
} from '../../context/ClinicContext';
import type { ParkedReceipt } from '../../types/inventory';
import {
  computeBatchTotalUnits,
  formatShortDate,
  getReceiptTotalUnits,
} from '../../utils/inventoryMath';
import { MOTION_DURATIONS } from '../../utils/motion';
import { BarcodeScanIcon, ItemSupplyIcon } from '../icons/ClinicIcons';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { HoldStepperButton } from '../ui/HoldStepperButton';
import { SlidingSegmentIndicator } from '../ui/SlidingSegmentIndicator';

const CameraScannerModal = lazy(() =>
  import('./CameraScannerModal').then((m) => ({ default: m.CameraScannerModal }))
);

const ZOOM_LEVELS = [1, 1.75, 2.5] as const;

interface ParkedReceiptViewProps {
  receipt: ParkedReceipt;
}

export function ParkedReceiptView({ receipt }: ParkedReceiptViewProps) {
  const { items, itemsById, incomingBatch } = useClinicData();
  const { pendingReceipts } = useClinicReceipts();
  const {
    addToBatch,
    setBatchItemQuantity,
    setBatchItemExpiry,
    removeBatchItem,
    commitIncomingBatch,
    discardReceipt,
    openReceipt,
    closeReceipt,
  } = useClinicActions();

  const [zoom, setZoom] = useState<(typeof ZOOM_LEVELS)[number]>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [openExpiryItemId, setOpenExpiryItemId] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMounted, setScannerMounted] = useState(false);
  const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());
  const zoomGroupRef = useRef<HTMLDivElement | null>(null);
  const removeTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = removeTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const animatedRemove = (itemId: string) => {
    if (removingIds.has(itemId)) return;
    setRemovingIds((prev) => {
      const next = new Set(prev);
      next.add(itemId);
      return next;
    });
    const timer = window.setTimeout(() => {
      removeBatchItem(itemId);
      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
      removeTimersRef.current.delete(itemId);
    }, MOTION_DURATIONS.rowExit);
    removeTimersRef.current.set(itemId, timer);
  };

  const isLogged = receipt.status === 'logged';
  const zoomIndex = ZOOM_LEVELS.indexOf(zoom);
  const queueIndex = isLogged
    ? -1
    : pendingReceipts.findIndex((r) => r.id === receipt.id);
  const showQueueBar = !isLogged && pendingReceipts.length > 1 && queueIndex >= 0;

  const searchResults = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return [];
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.barcodes.some((code) => code.includes(q))
    );
  }, [items, deferredSearch]);

  const totalUnits = computeBatchTotalUnits(incomingBatch);
  const savedTotalUnits = getReceiptTotalUnits(receipt);

  const handleSelectExpiry = (itemId: string, month: string, year: string) => {
    if (!month || !year) {
      setBatchItemExpiry(itemId, undefined);
      return;
    }
    setBatchItemExpiry(itemId, `${month}/${year}`);
  };

  return (
    <div className="relative pt-2.5 short:pt-2 xshort:pt-1.5 flex flex-col h-full min-h-0 overflow-hidden">
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-3.5 xshort:h-2.5 rounded-t-xl"
        style={{ backgroundColor: 'var(--accent-binder)' }}
        aria-hidden="true"
      />
      <section className="@container paper-sheet flex flex-col flex-1 min-h-0 overflow-hidden">
        {/* Top bar */}
        <div
          key={`hdr-${receipt.id}`}
          className="px-3.5 sm:px-4 py-3 xshort:py-1.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2 min-w-0 animate-slide-down">
            <button
              type="button"
              onClick={closeReceipt}
              aria-label="Back to Receive stock"
              className="min-w-[40px] min-h-[40px] xshort:min-h-[36px] xshort:min-w-[36px] -ml-1 flex items-center justify-center rounded-lg hover:bg-[#F0E6CE] clinic-transition-press cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2
                className="type-heading font-extrabold truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {receipt.label}
              </h2>
              <p className="type-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {isLogged
                  ? `Saved ${formatShortDate(receipt.loggedAt ?? receipt.createdAt)}`
                  : `Taken ${formatShortDate(receipt.createdAt)}`}
              </p>
            </div>
          </div>

          {!confirmDiscard ? (
            <button
              type="button"
              onClick={() => setConfirmDiscard(true)}
              className="min-h-[40px] px-3 rounded-lg type-sm font-semibold whitespace-nowrap shrink-0 clinic-transition-press animate-slide-down cursor-pointer"
              style={{ color: 'var(--status-empty)' }}
            >
              Delete
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0 animate-card-pop">
              <button
                type="button"
                onClick={() => discardReceipt(receipt.id)}
                className="min-h-[40px] px-3 rounded-lg type-sm font-semibold clinic-transition-press cursor-pointer"
                style={{ backgroundColor: 'var(--status-empty)', color: '#FFFDF8' }}
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="min-h-[40px] px-2.5 type-sm font-semibold clinic-transition-press cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {showQueueBar && (
          <div
            className="px-3.5 sm:px-4 py-1.5 border-b flex items-center justify-between gap-2 shrink-0"
            style={{
              backgroundColor: 'var(--status-low-tint)',
              borderColor: 'rgba(154, 91, 0, 0.22)',
            }}
          >
            <p className="type-sm font-semibold tabular-nums truncate" style={{ color: 'var(--status-low)' }}>
              Waiting slip {queueIndex + 1} of {pendingReceipts.length}
            </p>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label="Previous waiting slip"
                disabled={queueIndex <= 0}
                onClick={() => openReceipt(pendingReceipts[queueIndex - 1].id)}
                className="min-w-[34px] min-h-[34px] rounded-lg border flex items-center justify-center disabled:opacity-35 clinic-transition-press cursor-pointer disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'rgba(154, 91, 0, 0.22)',
                  color: 'var(--text-primary)',
                }}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next waiting slip"
                disabled={queueIndex >= pendingReceipts.length - 1}
                onClick={() => openReceipt(pendingReceipts[queueIndex + 1].id)}
                className="min-w-[34px] min-h-[34px] rounded-lg border flex items-center justify-center disabled:opacity-35 clinic-transition-press cursor-pointer disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'rgba(154, 91, 0, 0.22)',
                  color: 'var(--text-primary)',
                }}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Split-screen: stacked in narrow panes, side-by-side in wide panes (>=540px) or wide-short landscape phones */}
        <div className="flex-1 flex flex-col @[540px]:flex-row wide-short:flex-row min-h-0 overflow-hidden">
          <div
            className="border-b @[540px]:border-b-0 @[540px]:border-r @[540px]:w-[42%] @[540px]:max-w-[360px] wide-short:border-b-0 wide-short:border-r wide-short:w-[40%] wide-short:max-w-[340px] flex flex-col shrink-0 min-h-0"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: '#ECE4D3' }}
          >
            <div
              key={`tb-${receipt.id}`}
              className="flex items-center justify-between px-3.5 sm:px-4 py-2 xshort:py-1.5 border-b animate-slide-down"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-surface-subtle)',
                animationDelay: '60ms',
              }}
            >
              <span className="type-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Receipt photo
              </span>
              <div
                ref={zoomGroupRef}
                className="relative inline-flex rounded-lg p-0.5"
                style={{ backgroundColor: 'var(--border-hairline)' }}
                role="group"
                aria-label="Receipt zoom level"
              >
                <SlidingSegmentIndicator
                  activeIndex={zoomIndex}
                  containerRef={zoomGroupRef}
                  pillClassName="rounded-md"
                  pillStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    boxShadow: '0 1px 3px rgba(27,42,74,0.1)',
                  }}
                />
                {ZOOM_LEVELS.map((level) => {
                  const active = zoom === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      data-segment-item="true"
                      onClick={() => setZoom(level)}
                      className="relative z-10 min-h-[32px] px-2.5 rounded-md type-sm font-semibold tabular-nums clinic-transition-colors cursor-pointer"
                      style={{
                        color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {level}x
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="overflow-auto overscroll-contain max-h-[190px] short:max-h-[150px] xshort:max-h-[120px] @[540px]:max-h-none @[540px]:flex-1 wide-short:max-h-none wide-short:flex-1 p-3 xshort:p-2">
              <div
                key={`img-${receipt.id}`}
                className="clinic-receipt-zoom animate-card-pop"
                style={{
                  width: zoom === 1 ? '100%' : `${zoom * 100}%`,
                  maxWidth: zoom === 1 ? '320px' : 'none',
                  margin: '0 auto',
                  animationDelay: '100ms',
                }}
              >
                <img
                  src={receipt.imageDataUrl}
                  alt={receipt.label}
                  decoding="async"
                  className="w-full h-auto block rounded-lg shadow-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex-1 min-w-0 min-h-0 overflow-y-auto overscroll-contain clinic-scroll-fade">
            <div
              key={`body-${receipt.id}`}
              className="px-4 py-4 space-y-4 xshort:px-3.5 xshort:py-2.5 xshort:space-y-3 narrow:px-3"
            >
            {isLogged ? (
              /* Saved receipt history view */
              <div className="space-y-3">
                <div
                  className="flex items-baseline justify-between gap-2 animate-slide-down"
                  style={{ animationDelay: '120ms' }}
                >
                  <h2
                    className="type-heading font-extrabold inline-flex items-center gap-2"
                    style={{ color: 'var(--status-ok)' }}
                  >
                    <CheckCircle2 className="w-5 h-5 shrink-0 animate-check-pop" />
                    <span>Items received</span>
                  </h2>
                  <span className="type-sm font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {savedTotalUnits} {savedTotalUnits === 1 ? 'unit' : 'units'}
                  </span>
                </div>

                {receipt.loggedItems && receipt.loggedItems.length > 0 ? (
                  <div
                    className="divide-y border-t border-b"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {receipt.loggedItems.map((entry, idx) => (
                      <div
                        key={`${entry.itemId}-${idx}`}
                        className="py-3 flex items-center justify-between gap-3 animate-row-enter"
                        style={{ animationDelay: `${Math.min(140 + idx * 90, 680)}ms` }}
                      >
                        <div className="min-w-0">
                          <p className="type-body font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                            {entry.name}
                          </p>
                          {entry.optionalExpiry && (
                            <p className="type-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
                              Exp {entry.optionalExpiry}
                            </p>
                          )}
                        </div>
                        <span
                          className="type-body font-extrabold tabular-nums shrink-0"
                          style={{ color: 'var(--status-ok)' }}
                        >
                          +{entry.quantity} {formatUnitLabel(entry.unit, entry.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p
                    className="type-sm py-4 animate-row-enter"
                    style={{ color: 'var(--text-muted)', animationDelay: '160ms' }}
                  >
                    No item list saved for this receipt.
                  </p>
                )}
              </div>
            ) : (
              /* Pending receipt logging flow */
              <>
                <div className="flex gap-2 animate-slide-down" style={{ animationDelay: '120ms' }}>
                  <div className="relative flex-1 min-w-0">
                    <Search
                      className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search item from photo"
                      aria-label="Search item from photo"
                      className="w-full min-h-[46px] xshort:min-h-[40px] pl-10 pr-3 rounded-xl border type-body xshort:text-[14px] clinic-input"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    {searchResults.length > 0 && (
                      <div
                        className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 rounded-xl border overflow-hidden shadow-md divide-y max-h-52 overflow-y-auto overscroll-contain animate-slide-down"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        {searchResults.map((item, idx) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              addToBatch(item.id, 1);
                              setSearchQuery('');
                            }}
                            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#F0E6CE]/55 clinic-transition-colors animate-row-enter cursor-pointer"
                            style={{ animationDelay: `${Math.min(idx, 8) * 76}ms` }}
                          >
                            <span className="type-body font-semibold" style={{ color: 'var(--text-primary)' }}>
                              {item.name}
                            </span>
                            <span className="type-sm font-semibold" style={{ color: 'var(--accent-secondary)' }}>
                              +1 {formatUnitLabel(item.unit, 1)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setScannerMounted(true);
                      setScannerOpen(true);
                    }}
                    className="min-h-[46px] xshort:min-h-[40px] px-3 rounded-xl border flex items-center justify-center gap-1.5 font-semibold type-sm shrink-0 clinic-transition-press clinic-icon-lift cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--accent-secondary)',
                      color: 'var(--accent-secondary)',
                    }}
                  >
                    <BarcodeScanIcon className="w-5 h-5 icon-barcode" />
                    <span className="whitespace-nowrap">Scan box</span>
                  </button>
                </div>

                <div>
                  <h2
                    className="type-heading font-extrabold mb-2 animate-slide-down"
                    style={{ color: 'var(--text-primary)', animationDelay: '180ms' }}
                  >
                    Items on receipt (<AnimatedNumber value={incomingBatch.length} />)
                  </h2>

                  {incomingBatch.length === 0 ? (
                    <p
                      className="type-sm py-5 text-center rounded-xl animate-card-pop"
                      style={{
                        color: 'var(--text-muted)',
                        backgroundColor: 'var(--bg-surface-subtle)',
                        animationDelay: '220ms',
                      }}
                    >
                      Search or scan boxes shown on the photo.
                    </p>
                  ) : (
                    <div className="divide-y border-t border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                      {incomingBatch.map((entry, idx) => {
                        const item = itemsById.get(entry.itemId);
                        if (!item) return null;
                        const expiryOpen = openExpiryItemId === item.id;
                        const isExiting = removingIds.has(item.id);
                        const [savedMonth = '', savedYear = ''] = (entry.optionalExpiry ?? '').split('/');

                        return (
                          <div
                            key={item.id}
                            className={`py-3 space-y-2 ${
                              isExiting ? 'animate-row-exit' : 'animate-row-enter'
                            }`}
                            style={{ animationDelay: isExiting ? '0ms' : `${Math.min(idx * 70, 420)}ms` }}
                          >
                            <div className="flex flex-col min-[460px]:flex-row min-[460px]:items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ItemSupplyIcon item={item} className="w-7 h-7 shrink-0" />
                                <div className="min-w-0">
                                  <p className="type-body font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                                    {item.name}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => setOpenExpiryItemId(expiryOpen ? null : item.id)}
                                    className="type-sm font-medium clinic-transition-colors cursor-pointer"
                                    style={{ color: entry.optionalExpiry ? 'var(--status-ok)' : 'var(--text-muted)' }}
                                  >
                                    {entry.optionalExpiry
                                      ? `Exp ${entry.optionalExpiry}`
                                      : 'Add expiry'}
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0 self-end min-[460px]:self-auto">
                                <HoldStepperButton
                                  aria-label={`Decrease ${item.name}`}
                                  onStep={() => {
                                    if (entry.quantityToAdd <= 1) {
                                      animatedRemove(item.id);
                                    } else {
                                      setBatchItemQuantity(item.id, entry.quantityToAdd - 1);
                                    }
                                  }}
                                  className="w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer"
                                  style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-hairline)',
                                    color: 'var(--text-primary)',
                                  }}
                                >
                                  <Minus className="w-4 h-4" />
                                </HoldStepperButton>
                                <AnimatedNumber
                                  value={entry.quantityToAdd}
                                  className="min-w-[2.4rem] text-center font-display text-[18px] font-extrabold"
                                  style={{ color: 'var(--text-primary)' }}
                                />
                                <HoldStepperButton
                                  aria-label={`Increase ${item.name}`}
                                  onStep={() => setBatchItemQuantity(item.id, entry.quantityToAdd + 1)}
                                  className="w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer"
                                  style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-hairline)',
                                    color: 'var(--text-primary)',
                                  }}
                                >
                                  <Plus className="w-4 h-4" />
                                </HoldStepperButton>
                                <button
                                  type="button"
                                  aria-label={`Remove ${item.name} from receipt`}
                                  onClick={() => animatedRemove(item.id)}
                                  className="w-9 h-10 flex items-center justify-center rounded-lg clinic-trash-hover clinic-transition-press cursor-pointer"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {expiryOpen && (
                              <div className="flex items-center gap-2 pl-9 animate-slide-down">
                                <select
                                  aria-label={`Expiry month for ${item.name}`}
                                  value={savedMonth}
                                  onChange={(e) =>
                                    handleSelectExpiry(item.id, e.target.value, savedYear || '2028')
                                  }
                                  className="min-h-[40px] px-2.5 rounded-lg border type-sm"
                                  style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-hairline)',
                                    color: 'var(--text-primary)',
                                  }}
                                >
                                  <option value="">Month</option>
                                  {EXPIRY_MONTHS.map((m) => (
                                    <option key={m} value={m}>
                                      {m}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  aria-label={`Expiry year for ${item.name}`}
                                  value={savedYear}
                                  onChange={(e) =>
                                    handleSelectExpiry(item.id, savedMonth || '01', e.target.value)
                                  }
                                  className="min-h-[40px] px-2.5 rounded-lg border type-sm"
                                  style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-hairline)',
                                    color: 'var(--text-primary)',
                                  }}
                                >
                                  <option value="">Year</option>
                                  {EXPIRY_YEARS.map((y) => (
                                    <option key={y} value={y}>
                                      {y}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
            </div>
          </div>
        </div>

        <div
          key={`ftr-${receipt.id}`}
          className="px-3.5 sm:px-4 py-2.5 xshort:py-1.5 border-t shrink-0"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {isLogged ? (
            <button
              type="button"
              onClick={closeReceipt}
              className="w-full min-h-[48px] xshort:min-h-[38px] px-4 py-3 xshort:py-1.5 rounded-xl font-semibold type-body xshort:text-[14px] border clinic-transition-press animate-slide-down cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                animationDelay: '180ms',
              }}
            >
              Back to receipts
            </button>
          ) : (
            <button
              type="button"
              disabled={incomingBatch.length === 0}
              onClick={() => commitIncomingBatch(receipt.id)}
              className="w-full min-h-[48px] xshort:min-h-[38px] px-4 py-3 xshort:py-1.5 rounded-xl font-semibold type-body xshort:text-[14px] clinic-cta disabled:opacity-45 animate-slide-down cursor-pointer disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--text-primary)',
                animationDelay: '180ms',
              }}
            >
              {incomingBatch.length === 0
                ? 'Add items to save receipt'
                : `Save receipt (+${totalUnits} ${totalUnits === 1 ? 'unit' : 'units'})`}
            </button>
          )}
        </div>
      </section>

      <Suspense fallback={null}>
        {scannerMounted && (
          <CameraScannerModal
            open={scannerOpen}
            mode="receive"
            title="Scan box for receipt"
            subtitle="Counts are added to this receipt"
            onClose={() => setScannerOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
