import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy, Share2 } from 'lucide-react';
import { EXPIRING_SOON_MONTHS, formatUnitLabel } from '../../constants/config';
import { useClinic } from '../../context/ClinicContext';
import { getExpiringSoonItems, getRestockBuckets } from '../../utils/inventoryMath';
import {
  copyTextToClipboard,
  formatRestockText,
  shareRestockText,
} from '../../utils/restockFormatter';
import {
  ItemSupplyIcon,
  ReceiptSlipIcon,
} from '../icons/ClinicIcons';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface RestockRadarProps {
  compact?: boolean;
}

export function RestockRadar({ compact = false }: RestockRadarProps) {
  const {
    items,
    pendingReceipts,
    openReceipt,
    setWaitingQueueOpen,
    jumpToShelfItem,
    showNotice,
    isDemoActive,
    demoStep,
  } = useClinic();
  const [copiedRecently, setCopiedRecently] = useState(false);
  const [collapsed, setCollapsed] = useState({
    outOfStock: false,
    runningLow: false,
    expiringSoon: false,
  });

  // Ensure radar lists are expanded when the Watch demo spotlight highlights them
  useEffect(() => {
    if (isDemoActive && demoStep === 1) {
      setCollapsed((prev) => ({
        ...prev,
        outOfStock: false,
        runningLow: false,
      }));
    }
  }, [isDemoActive, demoStep]);

  const toggleSection = (key: 'outOfStock' | 'runningLow' | 'expiringSoon') => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const { outOfStock, runningLow } = getRestockBuckets(items);
  const expiringSoon = getExpiringSoonItems(items, new Date(), EXPIRING_SOON_MONTHS);
  const allStocked = outOfStock.length === 0 && runningLow.length === 0;
  const highlightRestock = isDemoActive && demoStep === 1;
  const highlightCopyBtn = isDemoActive && demoStep === 2;

  const handleCopy = async () => {
    const text = formatRestockText(items);
    const copied = await copyTextToClipboard(text);
    setCopiedRecently(true);
    window.setTimeout(() => setCopiedRecently(false), 2400);
    if (copied) {
      showNotice('Copied. Paste in Viber or Messenger.', 'ok');
    } else {
      showNotice('List ready. Copy manually if blocked.', 'low');
    }
  };

  const handleShare = async () => {
    const text = formatRestockText(items);
    const result = await shareRestockText('Clinic restock list', text);
    if (result === 'shared') {
      showNotice('List shared.', 'ok');
    } else if (result === 'copied') {
      setCopiedRecently(true);
      window.setTimeout(() => setCopiedRecently(false), 2400);
      showNotice('Copied. Paste in Viber or Messenger.', 'ok');
    } else if (result === 'failed') {
      showNotice('Could not share. Try Copy list.', 'low');
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      <div className="relative pt-2.5 short:pt-2 xshort:pt-1.5 flex flex-col flex-1 min-h-0 overflow-hidden">
        {!compact && (
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-3.5 xshort:h-2.5 rounded-t-xl"
            style={{ backgroundColor: 'var(--accent-binder)' }}
            aria-hidden="true"
          />
        )}

        <section
          data-tour="home-radar"
          className="paper-sheet flex flex-col flex-1 min-h-0 overflow-hidden"
        >
          <div
            data-tour="home-header"
            className={`px-4 sm:px-5 ${compact ? 'py-3.5' : 'py-3.5'} short:py-2.5 xshort:px-3.5 xshort:py-2 border-b shrink-0 flex items-center justify-between gap-3`}
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center min-w-0">
              <div className="min-w-0">
                {compact ? (
                  <h2
                    className="type-heading xshort:text-[16px] font-extrabold truncate"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Restock radar
                  </h2>
                ) : (
                  <h1
                    className="text-[19px] sm:text-[21px] short:text-[19px] xshort:text-[16px] font-extrabold leading-tight tracking-tight truncate"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Orogo Surgical Medical Clinic
                  </h1>
                )}
                <p className="type-sm mt-0.5 xshort:mt-0 xshort:text-[12px]" style={{ color: 'var(--text-muted)' }}>
                  Inventory Management System
                </p>
              </div>
            </div>

            {/* Compact inline Copy & Share actions on wide-short landscape phones */}
            <div className="hidden wide-short:flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-tour="copy-restock-btn"
                onClick={handleCopy}
                className={`min-h-[38px] px-3 rounded-xl font-semibold text-[13px] flex items-center justify-center gap-1.5 clinic-cta clinic-icon-lift cursor-pointer whitespace-nowrap ${
                  highlightCopyBtn || highlightRestock ? 'demo-target-pulse' : ''
                }`}
                style={{
                  backgroundColor: copiedRecently
                    ? 'var(--status-ok)'
                    : 'var(--accent-primary)',
                  color: copiedRecently ? '#FFFDF8' : 'var(--text-primary)',
                }}
              >
                {copiedRecently ? (
                  <span key="copied-ls" className="inline-flex items-center gap-1.5 animate-check-pop">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>Copied</span>
                  </span>
                ) : (
                  <span key="copy-ls" className="inline-flex items-center gap-1.5">
                    <Copy className="w-4 h-4 shrink-0 icon-copy" />
                    <span>Copy list</span>
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleShare();
                }}
                aria-label="Share restock list to Viber or Messenger"
                className="min-h-[38px] px-3 rounded-xl border font-semibold text-[13px] flex items-center justify-center gap-1.5 shrink-0 clinic-transition-press clinic-icon-lift cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <Share2 className="w-4 h-4 shrink-0 icon-share" />
                <span>Share</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain clinic-scroll-fade">
            <div className="px-3.5 sm:px-5 py-3 space-y-3.5 short:py-2.5 short:space-y-3 xshort:px-3.5 xshort:py-2 xshort:space-y-2.5 narrow:px-3">
            {pendingReceipts.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (pendingReceipts.length > 1) {
                    setWaitingQueueOpen(true);
                  } else {
                    openReceipt(pendingReceipts[0].id);
                  }
                }}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 short:py-2 xshort:px-3 xshort:py-1.5 rounded-xl border text-left clinic-transition-press clinic-row-interactive clinic-icon-lift animate-card-pop cursor-pointer"
                style={{
                  backgroundColor: 'var(--status-low-tint)',
                  borderColor: 'rgba(154, 91, 0, 0.25)',
                  color: 'var(--status-low)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ReceiptSlipIcon className="w-5 h-5 shrink-0 icon-receipt" />
                  <div className="min-w-0">
                    <p className="type-body font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {pendingReceipts.length === 1
                        ? '1 waiting receipt'
                        : `${pendingReceipts.length} waiting receipts`}
                    </p>
                    <p className="type-sm" style={{ color: 'var(--status-low)' }}>
                      {pendingReceipts.length > 1 ? 'Tap to review queue' : 'Tap to finish'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 shrink-0 row-chevron" aria-hidden="true" />
              </button>
            )}

            {allStocked ? (
              <div
                className="px-4 py-8 text-center rounded-xl animate-card-pop"
                style={{ backgroundColor: 'var(--status-ok-tint)' }}
              >
                <p
                  className="type-heading font-extrabold"
                  style={{ color: 'var(--status-ok)' }}
                >
                  All items in stock.
                </p>
                <p className="type-sm mt-1.5" style={{ color: 'var(--text-muted)' }}>
                  Nothing needs to be ordered.
                </p>
              </div>
            ) : (
              <>
                {outOfStock.length > 0 && (
                  <div data-tour="radar-out">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h2
                        className="type-heading font-extrabold"
                        style={{ color: 'var(--status-empty)' }}
                      >
                        Out of stock
                      </h2>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="type-sm font-semibold tabular-nums"
                          style={{ color: 'var(--status-empty)' }}
                        >
                          <AnimatedNumber value={outOfStock.length} /> {outOfStock.length === 1 ? 'item' : 'items'}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleSection('outOfStock')}
                          aria-expanded={!collapsed.outOfStock}
                          aria-label={collapsed.outOfStock ? 'Show out of stock list' : 'Hide out of stock list'}
                          className="min-w-[36px] min-h-[36px] rounded-lg border flex items-center justify-center clinic-transition-press cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--status-empty)',
                          }}
                        >
                          <ChevronDown
                            className="w-4 h-4 radar-chevron"
                            data-open={!collapsed.outOfStock}
                          />
                        </button>
                      </div>
                    </div>

                    <div
                      className="radar-accordion"
                      data-open={!collapsed.outOfStock}
                      aria-hidden={collapsed.outOfStock}
                    >
                      <div className="radar-accordion-inner">
                        <div
                          className="divide-y border-t border-b"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          {outOfStock.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              tabIndex={collapsed.outOfStock ? -1 : 0}
                              onClick={() => jumpToShelfItem(item.id)}
                              className="w-full py-2.5 short:py-2 xshort:py-1.5 flex items-center justify-between gap-2.5 text-left px-2 rounded-lg clinic-row-interactive cursor-pointer"
                              style={{
                                borderColor: 'var(--border-hairline)',
                              }}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <ItemSupplyIcon item={item} className="w-8 h-8 shrink-0 clinic-emblem" />
                                <div className="min-w-0">
                                  <p
                                    className="type-body font-semibold leading-snug"
                                    style={{ color: 'var(--text-primary)' }}
                                  >
                                    {item.name}
                                  </p>
                                  <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                                    Keep {item.minThreshold} {formatUnitLabel(item.unit, item.minThreshold)}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 text-right shrink-0">
                                <span
                                  className="type-body font-extrabold tabular-nums block whitespace-nowrap"
                                  style={{ color: 'var(--status-empty)' }}
                                >
                                  0 {formatUnitLabel(item.unit, 0)}
                                </span>
                                <ChevronRight
                                  className="w-4 h-4 shrink-0 row-chevron opacity-55"
                                  style={{ color: 'var(--status-empty)' }}
                                  aria-hidden="true"
                                />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {runningLow.length > 0 && (
                  <div data-tour="radar-low">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h2
                        className="type-heading font-extrabold"
                        style={{ color: 'var(--status-low)' }}
                      >
                        Running low
                      </h2>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="type-sm font-semibold tabular-nums"
                          style={{ color: 'var(--status-low)' }}
                        >
                          <AnimatedNumber value={runningLow.length} /> {runningLow.length === 1 ? 'item' : 'items'}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleSection('runningLow')}
                          aria-expanded={!collapsed.runningLow}
                          aria-label={collapsed.runningLow ? 'Show running low list' : 'Hide running low list'}
                          className="min-w-[36px] min-h-[36px] rounded-lg border flex items-center justify-center clinic-transition-press cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--status-low)',
                          }}
                        >
                          <ChevronDown
                            className="w-4 h-4 radar-chevron"
                            data-open={!collapsed.runningLow}
                          />
                        </button>
                      </div>
                    </div>

                    <div
                      className="radar-accordion"
                      data-open={!collapsed.runningLow}
                      aria-hidden={collapsed.runningLow}
                    >
                      <div className="radar-accordion-inner">
                        <div
                          className="divide-y border-t border-b"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          {runningLow.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              tabIndex={collapsed.runningLow ? -1 : 0}
                              onClick={() => jumpToShelfItem(item.id)}
                              className="w-full py-2.5 short:py-2 xshort:py-1.5 flex items-center justify-between gap-2.5 text-left px-2 rounded-lg clinic-row-interactive cursor-pointer"
                              style={{
                                borderColor: 'var(--border-hairline)',
                              }}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <ItemSupplyIcon item={item} className="w-8 h-8 shrink-0 clinic-emblem" />
                                <div className="min-w-0">
                                  <p
                                    className="type-body font-semibold leading-snug"
                                    style={{ color: 'var(--text-primary)' }}
                                  >
                                    {item.name}
                                  </p>
                                  <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                                    Keep {item.minThreshold} {formatUnitLabel(item.unit, item.minThreshold)}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 text-right shrink-0">
                                <span
                                  className="type-body font-extrabold tabular-nums block whitespace-nowrap"
                                  style={{ color: 'var(--status-low)' }}
                                >
                                  <AnimatedNumber value={item.quantity} /> {formatUnitLabel(item.unit, item.quantity)}
                                </span>
                                <ChevronRight
                                  className="w-4 h-4 shrink-0 row-chevron opacity-55"
                                  style={{ color: 'var(--status-low)' }}
                                  aria-hidden="true"
                                />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {expiringSoon.length > 0 && (
              <div data-tour="radar-expiring">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h2
                    className="type-heading font-extrabold"
                    style={{ color: 'var(--status-low)' }}
                  >
                    Expiring soon
                  </h2>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="type-sm font-semibold tabular-nums"
                      style={{ color: 'var(--status-low)' }}
                    >
                      <AnimatedNumber value={expiringSoon.length} /> {expiringSoon.length === 1 ? 'item' : 'items'}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleSection('expiringSoon')}
                      aria-expanded={!collapsed.expiringSoon}
                      aria-label={collapsed.expiringSoon ? 'Show expiring soon list' : 'Hide expiring soon list'}
                      className="min-w-[36px] min-h-[36px] rounded-lg border flex items-center justify-center clinic-transition-press cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--status-low)',
                      }}
                    >
                      <ChevronDown
                        className="w-4 h-4 radar-chevron"
                        data-open={!collapsed.expiringSoon}
                      />
                    </button>
                  </div>
                </div>

                <div
                  className="radar-accordion"
                  data-open={!collapsed.expiringSoon}
                  aria-hidden={collapsed.expiringSoon}
                >
                  <div className="radar-accordion-inner">
                    <div
                      className="divide-y border-t border-b"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {expiringSoon.map(({ item, status, label }) => {
                        const tone =
                          status === 'expired' ? 'var(--status-empty)' : 'var(--status-low)';
                        return (
                          <button
                            key={item.id}
                            type="button"
                            tabIndex={collapsed.expiringSoon ? -1 : 0}
                            onClick={() => jumpToShelfItem(item.id)}
                            className="w-full py-2.5 short:py-2 xshort:py-1.5 flex items-center justify-between gap-2.5 text-left px-2 rounded-lg clinic-row-interactive cursor-pointer"
                            style={{
                              borderColor: 'var(--border-hairline)',
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <ItemSupplyIcon item={item} className="w-8 h-8 shrink-0 clinic-emblem" />
                              <div className="min-w-0">
                                <p
                                  className="type-body font-semibold leading-snug"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {item.name}
                                </p>
                                <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                                  {item.quantity} {formatUnitLabel(item.unit, item.quantity)} on shelf
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 text-right shrink-0">
                              <span
                                className="type-sm font-bold tabular-nums whitespace-nowrap"
                                style={{ color: tone }}
                              >
                                {status === 'expired' ? `Expired ${label}` : `Exp ${label}`}
                              </span>
                              <ChevronRight
                                className="w-4 h-4 shrink-0 row-chevron opacity-55"
                                style={{ color: tone }}
                                aria-hidden="true"
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
            </div>
          </div>

          <div
            className="px-3.5 sm:px-5 py-2.5 short:py-2 xshort:px-3.5 xshort:py-1.5 border-t flex wide-short:hidden items-center gap-2 sm:gap-2.5 shrink-0"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <button
              type="button"
              data-tour="copy-restock-btn"
              onClick={handleCopy}
              className={`flex-1 min-w-0 min-h-[44px] short:min-h-[42px] xshort:min-h-[38px] px-3 sm:px-4 py-2 xshort:py-1.5 rounded-xl font-semibold type-body xshort:text-[14px] flex items-center justify-center gap-2 clinic-cta clinic-icon-lift cursor-pointer ${
                highlightCopyBtn || highlightRestock ? 'demo-target-pulse' : ''
              }`}
              style={{
                backgroundColor: copiedRecently
                  ? 'var(--status-ok)'
                  : 'var(--accent-primary)',
                color: copiedRecently ? '#FFFDF8' : 'var(--text-primary)',
              }}
            >
              {copiedRecently ? (
                <span key="copied" className="inline-flex items-center gap-2 animate-check-pop whitespace-nowrap">
                  <Check className="w-5 h-5 xshort:w-4 xshort:h-4 shrink-0" />
                  <span>Copied</span>
                </span>
              ) : (
                <span key="copy" className="inline-flex items-center gap-2 whitespace-nowrap">
                  <Copy className="w-5 h-5 xshort:w-4 xshort:h-4 shrink-0 icon-copy" />
                  <span>Copy list</span>
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                void handleShare();
              }}
              aria-label="Share restock list to Viber or Messenger"
              className="min-h-[44px] short:min-h-[42px] xshort:min-h-[38px] px-3.5 sm:px-4 py-2 xshort:py-1.5 rounded-xl border font-semibold type-body xshort:text-[14px] flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 clinic-transition-press clinic-icon-lift cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Share2 className="w-5 h-5 xshort:w-4 xshort:h-4 shrink-0 icon-share" />
              <span>Share</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
