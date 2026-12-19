import { ChevronRight, Clock, X } from 'lucide-react';
import {
  useClinicActions,
  useClinicReceipts,
  useClinicUI,
} from '../../context/ClinicContext';
import { useBackdropPause } from '../../hooks/useAdaptiveMotion';
import { formatShortDate } from '../../utils/inventoryMath';
import { MOTION_DURATIONS } from '../../utils/motion';
import { ReceiptSlipIcon } from '../icons/ClinicIcons';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

export function WaitingQueueDrawer() {
  const { pendingReceipts } = useClinicReceipts();
  const { isWaitingQueueOpen } = useClinicUI();
  const { setWaitingQueueOpen, openReceipt, setActiveTab } = useClinicActions();

  const presence = useAnimatedPresence(isWaitingQueueOpen, MOTION_DURATIONS.sheetExit);
  useBackdropPause(isWaitingQueueOpen);

  if (!presence.shouldRender) return null;

  const handleOpenSlip = (receiptId: string) => {
    setWaitingQueueOpen(false);
    openReceipt(receiptId);
  };

  const handleGoToReceive = () => {
    setWaitingQueueOpen(false);
    setActiveTab('receive');
  };

  return (
    <div
      className={`fixed inset-0 z-[72] flex items-end sm:items-stretch wide-short:items-stretch justify-center sm:justify-end wide-short:justify-end p-0 overflow-hidden ${
        presence.isClosing ? 'animate-backdrop-dim-out' : 'animate-backdrop-dim-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Waiting delivery receipts queue"
      onClick={() => setWaitingQueueOpen(false)}
    >
      <div
        className={`w-full sm:max-w-[440px] max-h-[88%] sm:h-full sm:max-h-full flex flex-col rounded-t-3xl sm:rounded-none sm:rounded-l-2xl border-t sm:border-t-0 sm:border-l shadow-2xl overflow-hidden ${
          presence.isClosing ? 'animate-settings-exit' : 'animate-settings-enter'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 xshort:px-4 xshort:py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ReceiptSlipIcon className="w-6 h-6 shrink-0" />
            <div className="min-w-0">
              <h2 className="type-heading font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>
                Waiting receipts ({pendingReceipts.length})
              </h2>
              <p className="type-sm truncate" style={{ color: 'var(--text-muted)' }}>
                Pick a slip to open side-by-side logging
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setWaitingQueueOpen(false)}
            aria-label="Close waiting receipts queue"
            className="min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center rounded-xl hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer shrink-0"
            style={{ color: 'var(--text-primary)' }}
          >
            <X className="w-5 h-5 icon-x" />
          </button>
        </div>

        {/* Queue list */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain clinic-scroll-fade px-4 py-3 space-y-2.5">
          {pendingReceipts.length === 0 ? (
            <div
              className="py-10 px-4 text-center rounded-xl"
              style={{ backgroundColor: 'var(--status-ok-tint)' }}
            >
              <p className="type-body font-bold" style={{ color: 'var(--status-ok)' }}>
                All caught up.
              </p>
              <p className="type-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                Every delivery slip has been logged.
              </p>
            </div>
          ) : (
            pendingReceipts.map((receipt, idx) => (
              <button
                key={receipt.id}
                type="button"
                onClick={() => handleOpenSlip(receipt.id)}
                className="w-full p-3 rounded-xl border flex items-center justify-between gap-3 text-left clinic-row-interactive animate-row-enter cursor-pointer"
                style={{
                  backgroundColor: idx === 0 ? 'var(--status-low-tint)' : 'var(--bg-surface)',
                  borderColor:
                    idx === 0 ? 'rgba(154, 91, 0, 0.3)' : 'var(--border-hairline)',
                  animationDelay: `${Math.min(idx * 80, 400)}ms`,
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-14 h-18 rounded-lg overflow-hidden border shrink-0 bg-[#ECE4D3]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <img
                      src={receipt.thumbnailDataUrl ?? receipt.imageDataUrl}
                      alt={receipt.label}
                      width={56}
                      height={72}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p
                      className="type-body font-bold truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {receipt.label}
                    </p>
                    <p
                      className="type-sm mt-0.5 flex items-center gap-1.5 tabular-nums"
                      style={{ color: 'var(--status-low)' }}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{idx === 0 ? 'Next in queue' : `Slip #${idx + 1}`}</span>
                    </p>
                    <p className="text-[13px] mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      Parked {formatShortDate(receipt.createdAt)}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="w-5 h-5 shrink-0 row-chevron"
                  style={{ color: idx === 0 ? 'var(--status-low)' : 'var(--text-muted)' }}
                  aria-hidden="true"
                />
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 border-t flex items-center gap-2.5 shrink-0 pb-safe sm:pb-3.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <button
            type="button"
            onClick={handleGoToReceive}
            className="flex-1 min-h-[46px] px-4 rounded-xl border type-sm font-semibold clinic-transition-press cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            Open Receive tab
          </button>
          {pendingReceipts.length > 0 && (
            <button
              type="button"
              onClick={() => handleOpenSlip(pendingReceipts[0].id)}
              className="flex-1 min-h-[46px] px-4 rounded-xl type-sm font-semibold clinic-cta cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--text-primary)',
              }}
            >
              Log first slip
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
