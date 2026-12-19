import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, ImageUp, X } from 'lucide-react';
import { MOTION_DURATIONS } from '../../utils/motion';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

export type CameraFailureReason = 'denied' | 'not-found' | 'unavailable';

interface CameraPermissionModalProps {
  open: boolean;
  reason: CameraFailureReason;
  message?: string;
  uploadLabel?: string;
  onAllowCamera: () => void | Promise<void>;
  onUploadInstead?: () => void;
  onDismiss: () => void;
}

export function CameraPermissionModal({
  open,
  reason,
  message,
  uploadLabel = 'Use photo instead',
  onAllowCamera,
  onUploadInstead,
  onDismiss,
}: CameraPermissionModalProps) {
  const presence = useAnimatedPresence(open, MOTION_DURATIONS.modalExit);
  const [requesting, setRequesting] = useState(false);

  if (!presence.shouldRender || typeof document === 'undefined') return null;

  const isDenied = reason === 'denied';
  const isNotFound = reason === 'not-found';

  const title = isDenied
    ? 'Allow camera access'
    : isNotFound
      ? 'No camera found'
      : 'Camera could not start';

  const description =
    message ||
    (isDenied
      ? 'This clinic scanner needs camera permission to read boxes or capture delivery slips. We open the back camera first whenever available.'
      : isNotFound
        ? 'We could not detect a camera on this device. You can upload a photo of the barcode or delivery slip instead.'
        : 'Please grant camera permission to try again. The app opens the back camera first and switches to the front camera if needed.');

  const handleRequest = async () => {
    setRequesting(true);
    try {
      await onAllowCamera();
    } finally {
      setRequesting(false);
    }
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-[85] flex items-center justify-center p-5 ${
        presence.isClosing ? 'animate-backdrop-exit' : 'animate-backdrop-fade'
      }`}
      style={{ backgroundColor: 'rgba(18, 29, 52, 0.56)' }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="camera-perm-title"
      onClick={onDismiss}
    >
      <div
        className={`w-full max-w-[380px] rounded-2xl border p-5 shadow-2xl space-y-4 ${
          presence.isClosing ? 'animate-card-exit' : 'animate-card-pop'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--status-low-tint)',
                color: 'var(--accent-secondary)',
              }}
            >
              <Camera className="w-5 h-5" />
            </div>
            <h3
              id="camera-perm-title"
              className="type-heading font-extrabold leading-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close camera prompt"
            className="min-w-[36px] min-h-[36px] -mr-1.5 -mt-1 flex items-center justify-center rounded-lg hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer shrink-0"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-5 h-5 icon-x" />
          </button>
        </div>

        <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {description}
        </p>

        {isDenied && (
          <div
            className="rounded-xl border px-3.5 py-2.5 text-[13px] leading-snug space-y-1"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <p className="font-semibold">If your browser keeps blocking it:</p>
            <p style={{ color: 'var(--text-muted)' }}>
              Tap the lock or camera icon in your address bar, set Camera to Allow, then press the button below.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2 pt-1">
          {!isNotFound && (
            <button
              type="button"
              disabled={requesting}
              onClick={() => {
                void handleRequest();
              }}
              className="w-full min-h-[46px] px-4 rounded-xl type-sm font-bold inline-flex items-center justify-center gap-2 clinic-cta cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--text-primary)',
              }}
            >
              <Camera className="w-4 h-4" />
              <span>{requesting ? 'Requesting permission...' : 'Allow camera access'}</span>
            </button>
          )}

          {onUploadInstead && (
            <button
              type="button"
              onClick={() => {
                onDismiss();
                onUploadInstead();
              }}
              className="w-full min-h-[44px] px-4 rounded-xl border type-sm font-semibold inline-flex items-center justify-center gap-2 clinic-transition-press cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent-secondary)',
              }}
            >
              <ImageUp className="w-4 h-4" />
              <span>{uploadLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDismiss}
            className="w-full min-h-[40px] px-4 rounded-xl type-sm font-semibold cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            Not now
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
