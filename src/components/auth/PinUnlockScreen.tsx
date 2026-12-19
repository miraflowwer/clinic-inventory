import { useState } from 'react';
import { Delete } from 'lucide-react';
import { useClinic } from '../../context/ClinicContext';
import { MOTION_DURATIONS } from '../../utils/motion';
import { ClinicBuildingIcon } from '../icons/ClinicIcons';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

export function PinUnlockScreen() {
  const { unlockSession } = useClinic();
  const [digits, setDigits] = useState('');
  const [errorText, setErrorText] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const handleDigit = (digit: string) => {
    if (digits.length >= 4) return;
    setErrorText('');
    const next = digits + digit;
    setDigits(next);

    if (next.length === 4) {
      const ok = unlockSession(next);
      if (!ok) {
        setErrorText('Wrong clinic PIN. Try again.');
        setShakeKey((k) => k + 1);
        window.setTimeout(() => setDigits(''), MOTION_DURATIONS.pinShakeClear);
      }
    }
  };

  const handleBackspace = () => {
    setErrorText('');
    setDigits((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setErrorText('');
    setDigits('');
  };

  return (
    <main className="h-full overflow-y-auto overscroll-contain flex items-center justify-center p-4 sm:p-5 xshort:p-2.5">
      <div className="relative w-full max-w-[360px] wide-short:max-w-[580px] pt-3 xshort:pt-2 animate-sheet-enter">
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-4 xshort:h-2.5 rounded-t-xl"
          style={{ backgroundColor: 'var(--accent-binder)' }}
          aria-hidden="true"
        />
        <section className="paper-sheet p-6 xshort:p-4 text-center flex flex-col wide-short:grid wide-short:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] wide-short:gap-5 wide-short:items-center">
          <div className="flex flex-col items-center justify-center">
            <div className="flex justify-center mb-3 xshort:mb-2">
              <ClinicBuildingIcon className="w-14 h-14 xshort:w-10 xshort:h-10 clinic-emblem" />
            </div>
            <h1
              className="text-[20px] sm:text-[22px] xshort:text-[18px] font-extrabold leading-tight tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Orogo Surgical Medical Clinic
            </h1>
            <p className="type-sm mt-1 xshort:mt-0.5 xshort:text-[12px]" style={{ color: 'var(--text-muted)' }}>
              Enter 4-digit clinic PIN for this shift
            </p>

            <div
              key={shakeKey}
              className={`flex justify-center gap-4 my-6 xshort:my-3.5 ${errorText ? 'animate-pin-shake' : ''}`}
              role="status"
              aria-label={`${digits.length} of 4 PIN digits entered`}
            >
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < digits.length;
                return (
                  <span
                    key={`${idx}-${filled}`}
                    className={`w-4 h-4 rounded-full border-2 clinic-transition-colors ${
                      filled ? 'animate-pin-dot' : ''
                    }`}
                    style={{
                      borderColor: errorText
                        ? 'var(--status-empty)'
                        : filled
                          ? 'var(--accent-secondary)'
                          : 'var(--border-hairline)',
                      backgroundColor: errorText
                        ? 'var(--status-empty)'
                        : filled
                          ? 'var(--accent-secondary)'
                          : 'transparent',
                    }}
                  />
                );
              })}
            </div>

            <div className="h-5 mb-2 wide-short:mb-0">
              {errorText ? (
                <p
                  className="type-sm font-semibold animate-slide-down"
                  style={{ color: 'var(--status-empty)' }}
                >
                  {errorText}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 xshort:gap-1.5">
            {KEYPAD_ROWS.flat().map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="h-14 xshort:h-10 rounded-xl font-display text-[22px] xshort:text-[18px] font-bold tabular-nums border clinic-key-press cursor-pointer"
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
              className="h-14 xshort:h-10 rounded-xl type-sm font-semibold border clinic-key-press cursor-pointer"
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
              onClick={() => handleDigit('0')}
              className="h-14 xshort:h-10 rounded-xl font-display text-[22px] xshort:text-[18px] font-bold tabular-nums border clinic-key-press cursor-pointer"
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
              aria-label="Delete last digit"
              className="h-14 xshort:h-10 rounded-xl flex items-center justify-center border clinic-key-press cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
