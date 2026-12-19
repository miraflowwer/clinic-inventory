import { useEffect, useRef, useState } from 'react';
import { Delete, X } from 'lucide-react';
import { formatUnitLabel } from '../../constants/config';
import type { InventoryItem } from '../../types/inventory';
import { MOTION_DURATIONS } from '../../utils/motion';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

interface NumericKeypadSheetProps {
  item: InventoryItem | null;
  onClose: () => void;
  onApply: (itemId: string, nextQuantity: number) => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function NumericKeypadSheet({
  item,
  onClose,
  onApply,
}: NumericKeypadSheetProps) {
  const [buffer, setBuffer] = useState('');
  const [digitDir, setDigitDir] = useState<'up' | 'down'>('up');
  const cachedItemRef = useRef<InventoryItem | null>(item);

  if (item) {
    cachedItemRef.current = item;
  }
  const activeItem = item ?? cachedItemRef.current;
  const presence = useAnimatedPresence(Boolean(item), MOTION_DURATIONS.sheetExit);

  useEffect(() => {
    if (item) {
      setBuffer(String(item.quantity));
      setDigitDir('up');
    }
  }, [item]);

  if (!presence.shouldRender || !activeItem) return null;

  const numericValue = buffer === '' ? 0 : Math.min(9999, parseInt(buffer, 10) || 0);

  const appendDigit = (digit: string) => {
    setDigitDir('up');
    setBuffer((prev) => {
      if (prev === '0') return digit;
      if (prev.length >= 4) return prev;
      return prev + digit;
    });
  };

  const handleBackspace = () => {
    setDigitDir('down');
    setBuffer((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setDigitDir('down');
    setBuffer('');
  };

  const handleApply = () => {
    onApply(activeItem.id, numericValue);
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
      aria-label={`Set count for ${activeItem.name}`}
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-[360px] wide-short:max-w-[540px] max-h-[92%] wide-short:max-h-[96%] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-2xl wide-short:rounded-2xl border p-5 xshort:p-3.5 pb-safe sm:pb-5 xshort:pb-3.5 shadow-xl ${
          presence.isClosing ? 'animate-sheet-exit' : 'animate-sheet-enter'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 mb-3 xshort:mb-2">
          <div className="min-w-0">
            <h2
              className="type-heading font-extrabold truncate"
              style={{ color: 'var(--text-primary)' }}
            >
              {activeItem.name}
            </h2>
            <p className="type-sm xshort:text-[12px]" style={{ color: 'var(--text-muted)' }}>
              Enter new shelf count ({formatUnitLabel(activeItem.unit, numericValue)})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keypad"
            className="min-w-[40px] min-h-[40px] xshort:min-w-[36px] xshort:min-h-[36px] -mt-1 -mr-1 flex items-center justify-center rounded-lg hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer shrink-0"
            style={{ color: 'var(--text-primary)' }}
          >
            <X className="w-5 h-5 icon-x" />
          </button>
        </div>

        <div className="grid grid-cols-1 wide-short:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-3.5 xshort:gap-2.5 wide-short:gap-x-4 wide-short:gap-y-2.5">
          <div
            className="px-4 py-3 xshort:py-2.5 rounded-xl border text-right wide-short:col-start-1 wide-short:row-start-1 wide-short:flex wide-short:flex-col wide-short:justify-center wide-short:items-end"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-baseline justify-end flex-wrap gap-x-2">
              <span
                key={`${buffer}-${digitDir}`}
                className={`font-display text-[32px] xshort:text-[28px] font-extrabold leading-none tabular-nums inline-block ${
                  digitDir === 'up' ? 'animate-num-up' : 'animate-num-down'
                }`}
                style={{ color: 'var(--text-primary)' }}
              >
                {buffer === '' ? '0' : buffer}
              </span>
              <span className="type-sm" style={{ color: 'var(--text-muted)' }}>
                {formatUnitLabel(activeItem.unit, numericValue)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 xshort:gap-1.5 wide-short:col-start-2 wide-short:row-start-1 wide-short:row-span-2">
            {DIGITS.map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => appendDigit(digit)}
                className="h-14 xshort:h-10 rounded-xl border font-display text-[22px] xshort:text-[18px] font-bold tabular-nums clinic-key-press cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              onClick={handleClear}
              className="h-14 xshort:h-10 rounded-xl border type-sm font-semibold clinic-key-press cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              Clear
            </button>

            <button
              type="button"
              onClick={() => appendDigit('0')}
              className="h-14 xshort:h-10 rounded-xl border font-display text-[22px] xshort:text-[18px] font-bold tabular-nums clinic-key-press cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              0
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Backspace digit"
              className="h-14 xshort:h-10 rounded-xl border flex items-center justify-center clinic-key-press cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleApply}
            className="w-full min-h-[48px] xshort:min-h-[42px] px-4 py-3 xshort:py-2 rounded-xl font-semibold type-body xshort:text-[14px] clinic-cta cursor-pointer wide-short:col-start-1 wide-short:row-start-2 wide-short:self-end"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--text-primary)',
            }}
          >
            Apply count
          </button>
        </div>
      </div>
    </div>
  );
}
