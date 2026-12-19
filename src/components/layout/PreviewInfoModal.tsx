import { X } from 'lucide-react';
import { useClinic } from '../../context/ClinicContext';
import { MOTION_DURATIONS } from '../../utils/motion';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

export function PreviewInfoModal() {
  const { isPreviewInfoOpen, setPreviewInfoOpen } = useClinic();
  const presence = useAnimatedPresence(isPreviewInfoOpen, MOTION_DURATIONS.sheetExit);

  if (!presence.shouldRender) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-stretch wide-short:items-stretch justify-center sm:justify-end wide-short:justify-end p-0 overflow-hidden"
      style={{ backgroundColor: 'rgba(27, 42, 74, 0.36)' }}
      role="dialog"
      aria-modal="true"
      aria-label="About this public preview"
      onClick={() => setPreviewInfoOpen(false)}
    >
      <div
        className={`w-full sm:max-w-[440px] wide-short:max-w-[420px] max-h-[90%] sm:h-full sm:max-h-full wide-short:h-full wide-short:max-h-full flex flex-col rounded-t-3xl sm:rounded-none sm:rounded-l-2xl wide-short:rounded-none wide-short:rounded-l-2xl border-t sm:border-t-0 sm:border-l wide-short:border-t-0 wide-short:border-l shadow-2xl overflow-hidden ${
          presence.isClosing ? 'animate-settings-exit' : 'animate-settings-enter'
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
          <h2 className="type-heading font-extrabold" style={{ color: 'var(--text-primary)' }}>
            Public preview
          </h2>
          <button
            type="button"
            onClick={() => setPreviewInfoOpen(false)}
            aria-label="Close preview notice"
            className="min-w-[40px] min-h-[40px] xshort:min-w-[36px] xshort:min-h-[36px] -mr-2 flex items-center justify-center rounded-xl hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <X className="w-5 h-5 icon-x" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain clinic-scroll-fade px-5 py-4 xshort:px-4 xshort:py-3 space-y-3 xshort:space-y-2.5">
          <p className="type-body" style={{ color: 'var(--text-primary)' }}>
            This is a demo copy for clinics and teams to try.
          </p>
          <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
            All item names, stock counts, shelf names, and receipts shown here are sample data only. They do not represent real clinic supplies or the final distributed version.
          </p>
          <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
            Changes you make save only inside this browser. No internet needed.
          </p>
        </div>

        <div
          className="px-5 py-3.5 xshort:px-4 xshort:py-2.5 border-t shrink-0 pb-safe sm:pb-3.5 xshort:pb-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <button
            type="button"
            onClick={() => setPreviewInfoOpen(false)}
            className="w-full min-h-[46px] xshort:min-h-[40px] rounded-xl type-body xshort:text-[14px] font-semibold clinic-cta cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--text-primary)',
            }}
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
