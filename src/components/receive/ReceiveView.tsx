import {
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CheckCircle2, ChevronRight, Clock, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { formatUnitLabel } from '../../constants/config';
import {
  useClinicActions,
  useClinicData,
  useClinicReceipts,
  useClinicUI,
} from '../../context/ClinicContext';
import {
  computeBatchTotalUnits,
  formatShortDate,
  getReceiptTotalUnits,
} from '../../utils/inventoryMath';
import { MOTION_DURATIONS } from '../../utils/motion';
import {
  BarcodeScanIcon,
  DeliveryBoxIcon,
  ItemSupplyIcon,
  ReceiptSlipIcon,
} from '../icons/ClinicIcons';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { HoldStepperButton } from '../ui/HoldStepperButton';
import { SlidingSegmentIndicator } from '../ui/SlidingSegmentIndicator';

const CameraScannerModal = lazy(() =>
  import('./CameraScannerModal').then((m) => ({ default: m.CameraScannerModal }))
);
const ParkedReceiptView = lazy(() =>
  import('./ParkedReceiptView').then((m) => ({ default: m.ParkedReceiptView }))
);
const ReceiptCaptureModal = lazy(() =>
  import('./ReceiptCaptureModal').then((m) => ({ default: m.ReceiptCaptureModal }))
);

type ReceiptFilter = 'pending' | 'logged';

export function ReceiveView() {
  const { items, itemsById, incomingBatch } = useClinicData();
  const { receipts, pendingReceipts, loggedReceipts } = useClinicReceipts();
  const { activeReceiptId, isDemoActive, demoStep } = useClinicUI();
  const {
    openReceipt,
    addToBatch,
    setBatchItemQuantity,
    removeBatchItem,
    commitIncomingBatch,
    parkReceipt,
  } = useClinicActions();

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMounted, setScannerMounted] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureMounted, setCaptureMounted] = useState(false);
  const [receiptTab, setReceiptTab] = useState<ReceiptFilter>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());
  const [recentlyAdded, setRecentlyAdded] = useState<{ id: string; key: number } | null>(null);
  const receiptTabsRef = useRef<HTMLDivElement | null>(null);
  const removeTimersRef = useRef<Map<string, number>>(new Map());
  const addedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const removeTimers = removeTimersRef.current;
    return () => {
      removeTimers.forEach((timerId) => window.clearTimeout(timerId));
      removeTimers.clear();
      if (addedTimerRef.current !== null) window.clearTimeout(addedTimerRef.current);
    };
  }, []);

  const flashAddedItem = (itemId: string) => {
    setRecentlyAdded((prev) => ({ id: itemId, key: (prev?.key ?? 0) + 1 }));
    if (addedTimerRef.current !== null) window.clearTimeout(addedTimerRef.current);
    addedTimerRef.current = window.setTimeout(() => {
      setRecentlyAdded(null);
    }, 1900);
  };

  const animatedRemoveBatchItem = (itemId: string) => {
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

  const activeReceipt = useMemo(
    () => receipts.find((r) => r.id === activeReceiptId) ?? null,
    [activeReceiptId, receipts]
  );

  const searchResults = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return [];
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.barcodes.some((code) => code.includes(q))
    );
  }, [items, deferredSearch]);

  if (activeReceipt) {
    return (
      <Suspense fallback={null}>
        <ParkedReceiptView receipt={activeReceipt} />
      </Suspense>
    );
  }

  const totalUnits = computeBatchTotalUnits(incomingBatch);
  const highlightScan = isDemoActive && demoStep === 3;
  const highlightPark = isDemoActive && demoStep === 4;
  const visibleReceipts = receiptTab === 'pending' ? pendingReceipts : loggedReceipts;
  const receiptTabIndex = receiptTab === 'pending' ? 0 : 1;

  const handleSaveCapturedReceipt = (
    imageDataUrl: string,
    label: string,
    openToLog: boolean,
    thumbnailDataUrl?: string
  ) => {
    const created = parkReceipt(imageDataUrl, label, thumbnailDataUrl);
    if (openToLog) {
      openReceipt(created.id);
    } else {
      setReceiptTab('pending');
    }
  };

  return (
    <div className="relative pt-2.5 short:pt-2 xshort:pt-1.5 flex flex-col h-full min-h-0 overflow-hidden">
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-3.5 xshort:h-2.5 rounded-t-xl"
        style={{ backgroundColor: 'var(--accent-binder)' }}
        aria-hidden="true"
      />
      <section className="paper-sheet flex flex-col flex-1 min-h-0 overflow-hidden">
        {/* Header */}
        <div
          className="px-4 sm:px-5 py-3.5 short:py-2.5 xshort:px-3.5 xshort:py-2 border-b shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-3 xshort:gap-2.5">
            <DeliveryBoxIcon className="w-10 h-10 sm:w-11 sm:h-11 short:w-9 short:h-9 xshort:w-8 xshort:h-8 shrink-0 clinic-emblem" />
            <div className="min-w-0">
              <h2
                className="text-[19px] sm:text-[21px] short:text-[19px] xshort:text-[16px] font-extrabold leading-tight tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                Receive stock
              </h2>
              <p className="type-sm mt-0.5 xshort:mt-0 xshort:text-[12px]" style={{ color: 'var(--text-muted)' }}>
                Scan boxes or save receipts
              </p>
            </div>
          </div>
        </div>

        {/* Body: single vertical flow on portrait/split-pane, 2-column side-by-side on wide-short landscape phones */}
        <div className="flex-1 min-h-0 overflow-y-auto wide-short:overflow-hidden overscroll-contain clinic-scroll-fade">
          <div className="px-3.5 sm:px-5 py-4 space-y-4 short:py-3 short:space-y-3 xshort:px-3.5 xshort:py-2.5 narrow:px-3 wide-short:h-full wide-short:grid wide-short:grid-cols-2 wide-short:gap-4 wide-short:space-y-0">
            <div className="space-y-4 short:space-y-3 xshort:space-y-2.5 wide-short:min-h-0 wide-short:overflow-y-auto wide-short:pr-1">
              {/* Primary sibling actions: Scan box & Park receipt */}
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                <button
                  type="button"
                  data-tour="receive-scan-btn"
                  onClick={() => {
                    setScannerMounted(true);
                    setScannerOpen(true);
                  }}
                  className={`min-w-0 min-h-[50px] xshort:min-h-[42px] px-2 sm:px-3 py-2.5 xshort:py-1.5 rounded-xl border font-semibold type-body text-[15px] narrow:text-[14px] sm:text-[16px] flex items-center justify-center gap-1.5 sm:gap-2 clinic-transition-press clinic-icon-lift cursor-pointer ${
                    highlightScan ? 'demo-target-pulse' : ''
                  }`}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--accent-secondary)',
                    color: 'var(--accent-secondary)',
                  }}
                >
                  <BarcodeScanIcon className="w-5 h-5 narrow:w-4 narrow:h-4 shrink-0 icon-barcode" />
                  <span className="whitespace-nowrap">Scan box</span>
                </button>

                <button
                  type="button"
                  data-tour="receive-park-btn"
                  onClick={() => {
                    setCaptureMounted(true);
                    setCaptureOpen(true);
                  }}
                  className={`min-w-0 min-h-[50px] xshort:min-h-[42px] px-2 sm:px-3 py-2.5 xshort:py-1.5 rounded-xl border font-semibold type-body text-[15px] narrow:text-[14px] sm:text-[16px] flex items-center justify-center gap-1.5 sm:gap-2 clinic-transition-press clinic-icon-lift cursor-pointer ${
                    highlightPark ? 'demo-target-pulse' : ''
                  }`}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ReceiptSlipIcon className="w-5 h-5 narrow:w-4 narrow:h-4 shrink-0 icon-receipt" />
                  <span className="whitespace-nowrap">Park receipt</span>
                </button>
              </div>

              {/* Manual search for loose items */}
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search item to add"
                  aria-label="Search item to add"
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border type-body clinic-input"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />

                {searchResults.length > 0 && (
                  <div
                    className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 rounded-xl border shadow-md divide-y max-h-52 overflow-y-auto overscroll-contain animate-slide-down"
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
                          flashAddedItem(item.id);
                          setSearchQuery('');
                        }}
                        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#F0E6CE]/55 clinic-row-interactive animate-row-enter cursor-pointer"
                        style={{
                          animationDelay: `${Math.min(idx * 55, 280)}ms`,
                        }}
                      >
                        <div className="min-w-0">
                          <p className="type-body font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                            {item.name}
                          </p>
                          <p className="type-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            {item.quantity} {formatUnitLabel(item.unit, item.quantity)} on shelf
                          </p>
                        </div>
                        <span className="type-sm font-semibold shrink-0" style={{ color: 'var(--accent-secondary)' }}>
                          +1
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Active unsaved quick-scan list (only visible when user has scanned/added items) */}
              {incomingBatch.length > 0 && (
                <div
                  className="rounded-xl border p-3.5 space-y-3 animate-card-pop"
                  style={{
                    backgroundColor: 'var(--status-low-tint)',
                    borderColor: 'rgba(154, 91, 0, 0.28)',
                  }}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="type-heading font-extrabold" style={{ color: 'var(--text-primary)' }}>
                      Ready to add (<AnimatedNumber value={totalUnits} />)
                    </h2>
                  </div>

                  <div
                    className="divide-y border-t border-b"
                    style={{ borderColor: 'rgba(154, 91, 0, 0.18)' }}
                  >
                    {incomingBatch.map((entry) => {
                      const item = itemsById.get(entry.itemId);
                      if (!item) return null;
                      const isRemoving = removingIds.has(item.id);
                      const isFlashing = recentlyAdded?.id === item.id;
                      return (
                        <div
                          key={`${item.id}-${isFlashing ? recentlyAdded.key : 0}`}
                          className={`py-2.5 px-1.5 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                            isRemoving
                              ? 'animate-row-exit'
                              : isFlashing
                                ? 'animate-item-added'
                                : 'animate-row-enter'
                          }`}
                          style={{ borderColor: 'rgba(154, 91, 0, 0.18)' }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ItemSupplyIcon item={item} className="w-7 h-7 shrink-0" />
                            <div className="min-w-0">
                              <p className="type-body font-semibold sm:truncate" style={{ color: 'var(--text-primary)' }}>
                                {item.name}
                              </p>
                              <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                                {formatUnitLabel(item.unit, entry.quantityToAdd)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-1 shrink-0">
                            <HoldStepperButton
                              aria-label={`Decrease ${item.name}`}
                              onStep={() => {
                                if (entry.quantityToAdd <= 1) {
                                  animatedRemoveBatchItem(item.id);
                                } else {
                                  setBatchItemQuantity(item.id, entry.quantityToAdd - 1);
                                }
                              }}
                              className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer"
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
                              className="min-w-[2.1rem] text-center font-display text-[17px] font-extrabold"
                              style={{ color: 'var(--text-primary)' }}
                            />
                            <HoldStepperButton
                              aria-label={`Increase ${item.name}`}
                              onStep={() => setBatchItemQuantity(item.id, entry.quantityToAdd + 1)}
                              className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer"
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
                              aria-label={`Remove ${item.name}`}
                              onClick={() => animatedRemoveBatchItem(item.id)}
                              className="w-8 h-9 flex items-center justify-center rounded-lg clinic-trash-hover clinic-transition-press cursor-pointer"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => commitIncomingBatch()}
                    className="w-full min-h-[46px] px-4 rounded-xl type-body font-semibold clinic-cta cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Add {totalUnits} {totalUnits === 1 ? 'unit' : 'units'} to stock
                  </button>
                </div>
              )}
            </div>

            {/* Parked receipts list */}
            <div
              data-tour="receive-receipts"
              className="pt-1 wide-short:pt-0 space-y-3 wide-short:min-h-0 wide-short:overflow-y-auto wide-short:pl-4 wide-short:border-l"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between gap-2.5 flex-wrap">
                <h2
                  className="type-heading font-extrabold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Parked receipts
                </h2>

                <div
                  ref={receiptTabsRef}
                  className="relative inline-flex p-1 rounded-xl shrink-0"
                  style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
                  role="tablist"
                  aria-label="Receipt status"
                >
                  <SlidingSegmentIndicator
                    activeIndex={receiptTabIndex}
                    containerRef={receiptTabsRef}
                    pillClassName="rounded-lg"
                    pillStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      boxShadow: '0 1px 4px rgba(27,42,74,0.08)',
                    }}
                  />
                  <button
                    type="button"
                    data-segment-item="true"
                    role="tab"
                    aria-selected={receiptTab === 'pending'}
                    onClick={() => setReceiptTab('pending')}
                    className="relative z-10 min-h-[40px] xshort:min-h-[36px] px-3 rounded-lg type-sm font-semibold whitespace-nowrap clinic-transition-press cursor-pointer"
                    style={{
                      color:
                        receiptTab === 'pending' ? 'var(--accent-secondary)' : 'var(--text-muted)',
                    }}
                  >
                    To log ({pendingReceipts.length})
                  </button>
                  <button
                    type="button"
                    data-segment-item="true"
                    role="tab"
                    aria-selected={receiptTab === 'logged'}
                    onClick={() => setReceiptTab('logged')}
                    className="relative z-10 min-h-[40px] xshort:min-h-[36px] px-3 rounded-lg type-sm font-semibold whitespace-nowrap clinic-transition-press cursor-pointer"
                    style={{
                      color:
                        receiptTab === 'logged' ? 'var(--accent-secondary)' : 'var(--text-muted)',
                    }}
                  >
                    Saved ({loggedReceipts.length})
                  </button>
                </div>
              </div>

              {visibleReceipts.length === 0 ? (
                <div
                  key={receiptTab}
                  className="py-7 px-4 text-center rounded-xl animate-row-enter"
                  style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
                >
                  <p className="type-body font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {receiptTab === 'pending'
                      ? 'No waiting receipts.'
                      : 'No saved receipts yet.'}
                  </p>
                  <p className="type-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                    {receiptTab === 'pending'
                      ? 'Tap Park receipt to save a photo.'
                      : 'Finished receipts stay here to check later.'}
                  </p>
                </div>
              ) : (
                <div
                  key={receiptTab}
                  className="divide-y border-t border-b"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  {visibleReceipts.map((receipt, idx) => {
                    const unitCount = getReceiptTotalUnits(receipt);
                    const isLogged = receipt.status === 'logged';
                    return (
                      <button
                        key={receipt.id}
                        type="button"
                        onClick={() => openReceipt(receipt.id)}
                        className="clinic-list-row w-full py-3 px-2 flex items-center justify-between gap-3 text-left rounded-xl clinic-row-interactive animate-row-enter cursor-pointer"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          animationDelay: `${Math.min(idx * 90, 460)}ms`,
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-12 h-14 rounded-lg overflow-hidden border shrink-0 bg-[#ECE4D3]"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <img
                              src={receipt.thumbnailDataUrl ?? receipt.imageDataUrl}
                              alt={receipt.label}
                              width={48}
                              height={56}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p
                              className="type-body font-semibold truncate"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {receipt.label}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              {isLogged ? (
                                <span
                                  className="type-sm font-medium inline-flex items-center gap-1"
                                  style={{ color: 'var(--status-ok)' }}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  {unitCount > 0 ? `${unitCount} received` : 'Saved'}
                                </span>
                              ) : (
                                <span
                                  className="type-sm font-medium inline-flex items-center gap-1"
                                  style={{ color: 'var(--status-low)' }}
                                >
                                  <Clock className="w-3.5 h-3.5 shrink-0" />
                                  Waiting
                                </span>
                              )}
                              <span aria-hidden="true" style={{ color: 'var(--border-hairline)' }}>
                                ·
                              </span>
                              <span className="type-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
                                {formatShortDate(receipt.loggedAt ?? receipt.createdAt)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <ChevronRight
                          className="w-5 h-5 shrink-0 row-chevron"
                          style={{ color: 'var(--text-muted)' }}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <Suspense fallback={null}>
        {scannerMounted && (
          <CameraScannerModal
            open={scannerOpen}
            mode="receive"
            onClose={() => setScannerOpen(false)}
            onCommitBatch={() => commitIncomingBatch()}
          />
        )}

        {captureMounted && (
          <ReceiptCaptureModal
            open={captureOpen}
            onClose={() => setCaptureOpen(false)}
            onSaveReceipt={handleSaveCapturedReceipt}
          />
        )}
      </Suspense>
    </div>
  );
}
