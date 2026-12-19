import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { formatUnitLabel } from '../../constants/config';
import { useClinicActions, useClinicData } from '../../context/ClinicContext';
import { useBackdropPause } from '../../hooks/useAdaptiveMotion';
import { computeBatchTotalUnits } from '../../utils/inventoryMath';
import { MOTION_DURATIONS } from '../../utils/motion';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { HoldStepperButton } from '../ui/HoldStepperButton';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';
import { BarcodeScannerPanel } from './BarcodeScannerPanel';

interface CameraScannerModalProps {
  open: boolean;
  mode: 'receive' | 'shelf' | 'demo';
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onScanMatched?: (itemId: string, barcode: string) => void;
  onCommitBatch?: () => void;
}

export function CameraScannerModal({
  open,
  mode,
  title,
  subtitle,
  onClose,
  onScanMatched,
  onCommitBatch,
}: CameraScannerModalProps) {
  const { itemsById, incomingBatch } = useClinicData();
  const { setBatchItemQuantity, removeBatchItem } = useClinicActions();
  const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());
  const removeTimersRef = useRef<Map<string, number>>(new Map());
  const presence = useAnimatedPresence(open, MOTION_DURATIONS.sheetExit);
  useBackdropPause(open);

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

  if (!presence.shouldRender) return null;

  const heading =
    title ??
    (mode === 'shelf'
      ? 'Scan box'
      : mode === 'demo'
        ? 'Scanner preview'
        : 'Scan box');

  const helper =
    subtitle ??
    (mode === 'shelf'
      ? 'Point at barcode or QR code'
      : mode === 'demo'
        ? 'Safe demo. Real stock stays unchanged.'
        : 'Scan each box to count it');

  const totalUnits = computeBatchTotalUnits(incomingBatch);

  const scannedListSection =
    mode === 'receive' && incomingBatch.length > 0 ? (
      <div
        className="px-4 py-3 xshort:py-2.5 border-t space-y-2 shrink-0"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-baseline justify-between">
          <p className="type-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            Scanned items (<AnimatedNumber value={totalUnits} />)
          </p>
        </div>
        <div
          className="divide-y max-h-40 wide-short:max-h-none overflow-y-auto overscroll-contain border-t border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {incomingBatch.map((entry) => {
            const item = itemsById.get(entry.itemId);
            if (!item) return null;
            const isExiting = removingIds.has(item.id);
            return (
              <div
                key={item.id}
                className={`py-2 flex items-center justify-between gap-2 ${
                  isExiting ? 'animate-row-exit' : 'animate-row-enter'
                }`}
              >
                <div className="min-w-0">
                  <p
                    className="type-sm font-semibold truncate"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {item.name}
                  </p>
                  <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                    {formatUnitLabel(item.unit, entry.quantityToAdd)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <HoldStepperButton
                    aria-label={`Remove one ${item.name}`}
                    onStep={() => {
                      if (entry.quantityToAdd <= 1) {
                        animatedRemove(item.id);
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
                    className="min-w-[2rem] text-center font-display text-[17px] font-extrabold"
                    style={{ color: 'var(--text-primary)' }}
                  />
                  <HoldStepperButton
                    aria-label={`Add one ${item.name}`}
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
                    aria-label={`Delete ${item.name}`}
                    onClick={() => animatedRemove(item.id)}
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
      </div>
    ) : null;

  return (
    <div
      className={`fixed inset-0 z-[70] flex items-end sm:items-center wide-short:items-center justify-center p-0 sm:p-6 wide-short:p-3 ${
        presence.isClosing ? 'animate-backdrop-exit' : 'animate-backdrop-fade'
      }`}
      style={{ backgroundColor: 'rgba(18, 29, 52, 0.62)' }}
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-[520px] wide-short:max-w-[700px] max-h-[94%] sm:max-h-[90%] wide-short:max-h-[95%] flex flex-col rounded-t-3xl sm:rounded-2xl wide-short:rounded-2xl border shadow-2xl overflow-hidden ${
          presence.isClosing ? 'animate-sheet-exit' : 'animate-camera-enter'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div
          className="px-4 sm:px-5 py-3 sm:py-3.5 xshort:py-2 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="min-w-0">
            <h2
              className="type-heading font-extrabold"
              style={{ color: 'var(--text-primary)' }}
            >
              {heading}
            </h2>
            <p className="type-sm truncate" style={{ color: 'var(--text-muted)' }}>
              {helper}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner view"
            className="min-w-[44px] min-h-[44px] xshort:min-w-[36px] xshort:min-h-[36px] -mr-2 flex items-center justify-center rounded-xl hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer shrink-0"
            style={{ color: 'var(--text-primary)' }}
          >
            <X className="w-5 h-5 icon-x" />
          </button>
        </div>

        {/* Dedicated live camera & QR scanner view */}
        <div className="flex-1 min-h-0 overflow-y-auto wide-short:overflow-hidden overscroll-contain flex flex-col">
          <BarcodeScannerPanel
            mode={mode}
            fullView
            extraContent={scannedListSection}
            onClose={onClose}
            onScanMatched={onScanMatched}
          />
        </div>

        {/* Footer */}
        <div
          className="px-4 sm:px-5 py-3 sm:py-3.5 xshort:py-2 border-t flex items-center gap-2.5 shrink-0 pb-safe sm:pb-3.5 xshort:pb-2"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {mode === 'receive' && onCommitBatch && incomingBatch.length > 0 ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] xshort:min-h-[38px] px-4 rounded-xl border type-body xshort:text-[14px] font-semibold clinic-transition-press cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                Keep open
              </button>
              <button
                type="button"
                onClick={() => {
                  onCommitBatch();
                  onClose();
                }}
                className="flex-1 min-h-[48px] xshort:min-h-[38px] px-4 rounded-xl type-body xshort:text-[14px] font-semibold clinic-cta cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--text-primary)',
                }}
              >
                Add {totalUnits} to stock
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] xshort:min-h-[38px] px-4 rounded-xl type-body xshort:text-[14px] font-semibold clinic-cta cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--text-primary)',
              }}
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
