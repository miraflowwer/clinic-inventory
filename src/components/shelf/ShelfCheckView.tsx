import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, Search } from 'lucide-react';
import { formatUnitLabel } from '../../constants/config';
import { useClinic } from '../../context/ClinicContext';
import type { InventoryItem } from '../../types/inventory';
import { getLocalDateString, getStockLevel } from '../../utils/inventoryMath';
import { BarcodeScanIcon, ItemSupplyIcon, MedicineShelfIcon } from '../icons/ClinicIcons';
import { CameraScannerModal } from '../receive/CameraScannerModal';
import { ItemFormSheet } from './ItemFormSheet';
import { NumericKeypadSheet } from './NumericKeypadSheet';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { HoldStepperButton } from '../ui/HoldStepperButton';
import { SlidingSegmentIndicator } from '../ui/SlidingSegmentIndicator';

export function ShelfCheckView() {
  const {
    items,
    sections,
    adjustItemQuantity,
    setItemQuantity,
    highlightedItemId,
    clearHighlightedItem,
    showNotice,
    isDemoActive,
    demoStep,
  } = useClinic();

  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [keypadItem, setKeypadItem] = useState<InventoryItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [rowBump, setRowBump] = useState<{ id: string; dir: 'up' | 'down'; key: number } | null>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const filterTabsRef = useRef<HTMLDivElement | null>(null);
  const bumpTimerRef = useRef<number | null>(null);

  const todayStr = getLocalDateString();
  const highlightShelf = isDemoActive && demoStep === 5;
  const activeFilterIndex =
    selectedSectionId === 'all'
      ? 0
      : Math.max(
          0,
          sections.findIndex((s) => s.id === selectedSectionId) + 1
        );

  useEffect(() => {
    return () => {
      if (bumpTimerRef.current !== null) window.clearTimeout(bumpTimerRef.current);
    };
  }, []);

  const triggerAdjust = (itemId: string, delta: number) => {
    adjustItemQuantity(itemId, delta);
    setRowBump((prev) => ({
      id: itemId,
      dir: delta >= 0 ? 'up' : 'down',
      key: (prev?.key ?? 0) + 1,
    }));
    if (bumpTimerRef.current !== null) window.clearTimeout(bumpTimerRef.current);
    bumpTimerRef.current = window.setTimeout(() => {
      setRowBump(null);
    }, 880);
  };

  // Scroll to highlighted item when jumping from Restock radar or camera scan
  useEffect(() => {
    if (!highlightedItemId) return;
    setSelectedSectionId('all');
    const row = rowRefs.current.get(highlightedItemId);
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const timer = window.setTimeout(() => {
      clearHighlightedItem();
    }, 5600);
    return () => window.clearTimeout(timer);
  }, [clearHighlightedItem, highlightedItemId]);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const visibleSections =
      selectedSectionId === 'all'
        ? sections
        : sections.filter((s) => s.id === selectedSectionId);

    return visibleSections
      .map((section) => {
        const sectionItems = items
          .filter((item) => item.sectionId === section.id)
          .filter(
            (item) =>
              !q ||
              item.name.toLowerCase().includes(q) ||
              item.barcodes.some((code) => code.includes(q))
          )
          .sort((a, b) => a.name.localeCompare(b.name));
        return { section, items: sectionItems };
      })
      .filter((group) => group.items.length > 0);
  }, [items, searchQuery, sections, selectedSectionId]);

  const totalVisibleItems = filteredSections.reduce(
    (sum, group) => sum + group.items.length,
    0
  );

  const handleOpenNew = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item: InventoryItem) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const handleShelfScanMatched = (itemId: string) => {
    const matched = items.find((i) => i.id === itemId);
    setScannerOpen(false);
    setSelectedSectionId('all');
    setSearchQuery('');
    if (matched) {
      showNotice(`Found ${matched.name}. Tap minus or plus to adjust.`, 'ok');
    }
    window.setTimeout(() => {
      const el = rowRefs.current.get(itemId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 90);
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
          className="px-3.5 sm:px-5 py-3.5 short:py-2.5 short:space-y-2 xshort:px-3.5 xshort:py-2 xshort:space-y-1.5 border-b space-y-2.5 sm:space-y-3 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center justify-between gap-2.5 wide-short:gap-2">
            <div className="flex items-center gap-3 xshort:gap-2 min-w-0 shrink-0">
              <MedicineShelfIcon className="w-10 h-10 sm:w-11 sm:h-11 short:w-9 short:h-9 xshort:w-7 xshort:h-7 shrink-0 clinic-emblem" />
              <div className="min-w-0">
                <h2
                  className="text-[19px] sm:text-[21px] short:text-[19px] xshort:text-[16px] font-extrabold leading-tight tracking-tight whitespace-nowrap"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Shelf check
                </h2>
                <p className="type-sm mt-0.5 xshort:hidden" style={{ color: 'var(--text-muted)' }}>
                  Tap or hold minus / plus to count
                </p>
              </div>
            </div>

            {/* Inline compact search + Scan + New item on wide-short landscape phones */}
            <div className="hidden wide-short:flex items-center gap-1.5 flex-1 min-w-0 justify-end">
              <div className="relative flex-1 max-w-[260px] min-w-[130px]">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find item"
                  aria-label="Find medicine or supply"
                  className="w-full min-h-[38px] pl-9 pr-2.5 rounded-xl border text-[14px] clinic-input"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <button
                type="button"
                aria-label="Scan box to find item on shelf"
                onClick={() => setScannerOpen(true)}
                className="min-h-[38px] px-2.5 rounded-xl border flex items-center justify-center gap-1.5 font-semibold text-[13px] shrink-0 clinic-transition-press clinic-icon-lift cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--accent-secondary)',
                  color: 'var(--accent-secondary)',
                }}
              >
                <BarcodeScanIcon className="w-4 h-4 shrink-0 icon-barcode" />
                <span>Scan</span>
              </button>
              <button
                type="button"
                onClick={handleOpenNew}
                className="min-h-[38px] px-3 rounded-xl font-semibold text-[13px] flex items-center justify-center gap-1 shrink-0 clinic-cta clinic-icon-plus cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--text-primary)',
                }}
              >
                <Plus className="w-4 h-4 icon-plus" />
                <span>New item</span>
              </button>
            </div>
          </div>

          {/* Search + inline camera scan button (standard portrait / tablet / desktop) */}
          <div className="flex wide-short:hidden gap-2">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find item"
                aria-label="Find medicine or supply"
                className="w-full min-h-[46px] xshort:min-h-[40px] pl-10 pr-3 rounded-xl border type-body xshort:text-[14px] clinic-input"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
            <button
              type="button"
              aria-label="Scan box to find item on shelf"
              onClick={() => setScannerOpen(true)}
              className="min-h-[46px] xshort:min-h-[40px] px-2.5 sm:px-3.5 rounded-xl border flex items-center justify-center gap-1.5 font-semibold type-sm shrink-0 clinic-transition-press clinic-icon-lift cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--accent-secondary)',
                color: 'var(--accent-secondary)',
              }}
            >
              <BarcodeScanIcon className="w-5 h-5 xshort:w-4 xshort:h-4 shrink-0 icon-barcode" />
              <span className="whitespace-nowrap">Scan box</span>
            </button>
          </div>

          {/* Single connected segmented control for shelf categories with sliding pill */}
          <div
            ref={filterTabsRef}
            data-tour="shelf-filters"
            className={`relative flex overflow-x-auto no-scrollbar p-1 xshort:p-0.5 rounded-xl ${
              highlightShelf ? 'demo-target-pulse' : ''
            }`}
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
            role="tablist"
            aria-label="Filter by shelf section"
          >
            <SlidingSegmentIndicator
              activeIndex={activeFilterIndex}
              containerRef={filterTabsRef}
              pillClassName="rounded-lg"
              pillStyle={{
                backgroundColor: 'var(--accent-secondary)',
                boxShadow: '0 2px 6px rgba(31, 78, 140, 0.22)',
              }}
            />
            <button
              type="button"
              data-segment-item="true"
              role="tab"
              aria-selected={selectedSectionId === 'all'}
              onClick={() => setSelectedSectionId('all')}
              className="relative z-10 flex-1 min-h-[40px] xshort:min-h-[34px] px-3 rounded-lg type-sm font-semibold whitespace-nowrap shrink-0 clinic-transition-press cursor-pointer"
              style={{
                color:
                  selectedSectionId === 'all' ? '#FFFDF8' : 'var(--text-primary)',
              }}
            >
              All
            </button>
            {sections.map((section) => {
              const active = selectedSectionId === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  data-segment-item="true"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedSectionId(section.id)}
                  className="relative z-10 flex-1 min-h-[40px] xshort:min-h-[34px] px-3 rounded-lg type-sm font-semibold whitespace-nowrap shrink-0 clinic-transition-press cursor-pointer"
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

        {/* Scrollable shelf list */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain clinic-scroll-fade">
          <div
            key={selectedSectionId}
            className="px-3.5 sm:px-5 py-3 space-y-4 short:py-2.5 short:space-y-3.5 xshort:py-2 xshort:space-y-2.5 narrow:px-3"
          >
          {totalVisibleItems === 0 ? (
            <div
              className="py-8 px-4 text-center rounded-xl animate-card-pop"
              style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
            >
              <p className="type-body font-semibold" style={{ color: 'var(--text-primary)' }}>
                No matching items on this shelf.
              </p>
              <p className="type-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                Try another search or add a new item below.
              </p>
            </div>
          ) : (
            filteredSections.map(({ section, items: sectionItems }, sectionIdx) => (
              <div key={section.id} data-tour={sectionIdx === 0 ? 'shelf-first-group' : undefined}>
                <div
                  className={`flex items-baseline justify-between mb-1.5 ${
                    isDemoActive ? '' : 'animate-slide-down'
                  }`}
                  style={{
                    animationDelay: isDemoActive
                      ? undefined
                      : `${Math.min(sectionIdx * 90, 270)}ms`,
                  }}
                >
                  <h2
                    className="type-heading font-extrabold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {section.name}
                  </h2>
                  <span
                    className="type-sm tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {sectionItems.length} {sectionItems.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <div
                  className="divide-y border-t border-b"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  {sectionItems.map((item, itemIdx) => {
                    const level = getStockLevel(item);
                    const updatedToday = item.lastCheckedDate === todayStr;
                    const isHighlighted = highlightedItemId === item.id;
                    const isBumping = rowBump?.id === item.id;
                    const bumpClass = isBumping
                      ? rowBump.dir === 'up'
                        ? 'animate-row-bump-up'
                        : 'animate-row-bump-down'
                      : '';

                    return (
                      <div
                        key={item.id}
                        data-tour={
                          sectionIdx === 0 && itemIdx === 0
                            ? 'shelf-first-item'
                            : undefined
                        }
                        ref={(el) => {
                          if (el) {
                            rowRefs.current.set(item.id, el);
                          } else {
                            rowRefs.current.delete(item.id);
                          }
                        }}
                        className={`py-2.5 short:py-2 xshort:py-1.5 px-1.5 sm:px-2 flex items-center justify-between gap-2 clinic-transition-colors ${
                          isDemoActive ? '' : 'animate-row-enter'
                        } ${
                          isHighlighted ? 'animate-shelf-flash' : bumpClass
                        }`}
                        style={{
                          animationDelay:
                            isBumping || isDemoActive
                              ? '0ms'
                              : `${Math.min(itemIdx * 72, 540)}ms`,
                          backgroundColor: isHighlighted
                            ? 'var(--status-low-tint)'
                            : updatedToday
                              ? 'rgba(240, 230, 206, 0.55)'
                              : 'transparent',
                          borderRadius: isHighlighted || updatedToday ? '10px' : '0px',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="flex-1 min-w-0 text-left pr-1 rounded-lg clinic-transition-press cursor-pointer flex items-center gap-3"
                        >
                          <ItemSupplyIcon item={item} className="w-8 h-8 shrink-0 clinic-emblem" />
                          <div className="min-w-0">
                            <span
                              className="type-body font-semibold leading-snug block"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {item.name}
                            </span>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="type-sm" style={{ color: 'var(--text-muted)' }}>
                                {formatUnitLabel(item.unit, item.quantity)}
                              </span>
                              {item.expiryBatches && item.expiryBatches.length > 1 ? (
                                <>
                                  <span aria-hidden="true" style={{ color: 'var(--border-hairline)' }}>
                                    ·
                                  </span>
                                  <span className="type-sm tabular-nums" style={{ color: 'var(--status-low)' }}>
                                    {item.expiryBatches
                                      .map((batch) =>
                                        batch.optionalExpiry
                                          ? `${batch.quantity} Exp ${batch.optionalExpiry}`
                                          : `${batch.quantity} no exp`
                                      )
                                      .join(' · ')}
                                  </span>
                                </>
                              ) : item.optionalExpiry ? (
                                <>
                                  <span aria-hidden="true" style={{ color: 'var(--border-hairline)' }}>
                                    ·
                                  </span>
                                  <span className="type-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
                                    Exp {item.optionalExpiry}
                                  </span>
                                </>
                              ) : null}
                              {updatedToday && (
                                <>
                                  <span aria-hidden="true" style={{ color: 'var(--border-hairline)' }}>
                                    ·
                                  </span>
                                  <span
                                    className="type-sm font-medium inline-flex items-center gap-1 animate-check-pop"
                                    style={{ color: 'var(--status-ok)' }}
                                  >
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    Updated today
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                          <HoldStepperButton
                            aria-label={`Subtract one ${item.unit} from ${item.name}`}
                            onStep={() => triggerAdjust(item.id, -1)}
                            disabled={item.quantity <= 0}
                            className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <Minus className="w-4 h-4" />
                          </HoldStepperButton>

                          <button
                            type="button"
                            aria-label={`Type exact count for ${item.name}, currently ${item.quantity}`}
                            onClick={() => setKeypadItem(item)}
                            className="min-w-[40px] sm:min-w-[46px] h-10 sm:h-11 px-1.5 sm:px-2 rounded-xl font-display text-[19px] narrow:text-[17px] font-extrabold tabular-nums clinic-transition-press hover:bg-[#E2D6BC]/55 cursor-pointer"
                            style={{
                              color:
                                level === 'empty'
                                  ? 'var(--status-empty)'
                                  : level === 'low'
                                    ? 'var(--status-low)'
                                    : 'var(--text-primary)',
                            }}
                          >
                            <AnimatedNumber value={item.quantity} />
                          </button>

                          <HoldStepperButton
                            aria-label={`Add one ${item.unit} to ${item.name}`}
                            onStep={() => triggerAdjust(item.id, 1)}
                            className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center cursor-pointer"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <Plus className="w-4 h-4" />
                          </HoldStepperButton>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}

          </div>
        </div>

        {/* Pinned New item footer (hidden on wide-short landscape phones where New item lives in the header) */}
        <div
          className="px-3.5 sm:px-5 py-2.5 short:py-2 xshort:py-1.5 border-t shrink-0 wide-short:hidden"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <button
            type="button"
            onClick={handleOpenNew}
            className="w-full min-h-[44px] short:min-h-[42px] xshort:min-h-[38px] px-4 py-2 xshort:py-1.5 rounded-xl border font-semibold type-body xshort:text-[14px] flex items-center justify-center gap-2 clinic-transition-press clinic-icon-plus cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent-secondary)',
              color: 'var(--accent-secondary)',
            }}
          >
            <Plus className="w-5 h-5 xshort:w-4 xshort:h-4 icon-plus" />
            <span>New item</span>
          </button>
        </div>
      </section>

      <NumericKeypadSheet
        item={keypadItem}
        onClose={() => setKeypadItem(null)}
        onApply={setItemQuantity}
      />

      <ItemFormSheet
        open={formOpen}
        editingItem={editingItem}
        onClose={() => setFormOpen(false)}
      />

      <CameraScannerModal
        open={scannerOpen}
        mode="shelf"
        title="Scan box"
        subtitle="Find an item on the shelf"
        onClose={() => setScannerOpen(false)}
        onScanMatched={handleShelfScanMatched}
      />
    </div>
  );
}
