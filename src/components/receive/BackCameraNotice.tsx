import { createPortal } from 'react-dom';
import { MOTION_DURATIONS } from '../../utils/motion';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

interface BackCameraNoticeProps {
  open: boolean;
  onDismiss: () => void;
}

export function BackCameraNotice({ open, onDismiss }: BackCameraNoticeProps) {
  const presence = useAnimatedPresence(open, MOTION_DURATIONS.modalExit);

  if (!presence.shouldRender || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[90] flex items-center justify-center p-5 ${
        presence.isClosing ? 'animate-backdrop-exit' : 'animate-backdrop-fade'
      }`}
      style={{ backgroundColor: 'rgba(18, 29, 52, 0.45)' }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="back-cam-notice-title"
      onClick={onDismiss}
    >
      <div
        className={`w-full max-w-[340px] rounded-2xl border p-5 shadow-2xl space-y-3 ${
          presence.isClosing ? 'animate-card-exit' : 'animate-card-pop'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          id="back-cam-notice-title"
          className="type-heading font-extrabold"
          style={{ color: 'var(--text-primary)' }}
        >
          Back camera not available
        </h3>
        <p className="type-body" style={{ color: 'var(--text-muted)' }}>
          Using your front camera instead.
        </p>
        <button
          type="button"
          onClick={onDismiss}
          className="w-full min-h-[44px] px-4 rounded-xl type-body font-semibold clinic-cta cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--text-primary)',
          }}
        >
          OK
        </button>
      </div>
    </div>,
    document.body
  );
}
