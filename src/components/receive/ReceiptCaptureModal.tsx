import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, ImageUp, RefreshCw, RotateCcw, X } from 'lucide-react';
import { MAX_RECEIPT_IMAGE_WIDTH, RECEIPT_JPEG_QUALITY } from '../../constants/config';
import {
  compressReceiptImageWithThumbnail,
  createThumbnailFromCanvas,
} from '../../utils/imageCompress';
import { useBackdropPause } from '../../hooks/useAdaptiveMotion';
import {
  acquireCameraWithBackDefault,
  isCameraPermissionError,
  isLikelyFrontCamera,
  type CameraFacing,
} from '../../utils/cameraFallback';
import { MOTION_DURATIONS } from '../../utils/motion';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';
import { BackCameraNotice } from './BackCameraNotice';
import {
  CameraPermissionModal,
  type CameraFailureReason,
} from './CameraPermissionModal';

interface ReceiptCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onSaveReceipt: (
    imageDataUrl: string,
    label: string,
    openToLog: boolean,
    thumbnailDataUrl?: string
  ) => void;
}

export function ReceiptCaptureModal({
  open,
  onClose,
  onSaveReceipt,
}: ReceiptCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<CameraFacing>('environment');
  const [activeIsFront, setActiveIsFront] = useState(false);
  const [showBackCamNotice, setShowBackCamNotice] = useState(false);
  const [showPermModal, setShowPermModal] = useState(false);
  const [cameraFailureReason, setCameraFailureReason] =
    useState<CameraFailureReason>('unavailable');
  const [retryCount, setRetryCount] = useState(0);
  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'unavailable'>('starting');
  const [cameraMessage, setCameraMessage] = useState('');
  const [activeLabel, setActiveLabel] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewThumbUrl, setPreviewThumbUrl] = useState<string | null>(null);
  const [receiptName, setReceiptName] = useState('');
  const [busy, setBusy] = useState(false);
  const [shutterFlashKey, setShutterFlashKey] = useState(0);
  const presence = useAnimatedPresence(open, MOTION_DURATIONS.sheetExit);
  useBackdropPause(open);

  useEffect(() => {
    if (!open) {
      setPreviewDataUrl(null);
      setPreviewThumbUrl(null);
      setReceiptName('');
      setShowBackCamNotice(false);
      setShowPermModal(false);
      setFacingMode('environment');
      setActiveIsFront(false);
      return;
    }
    if (previewDataUrl) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    async function start() {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraState('starting');
      setCameraMessage('');

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        if (!cancelled) {
          setCameraState('unavailable');
          setCameraFailureReason('not-found');
          setCameraMessage('No camera here. Upload a photo instead.');
          setShowPermModal(true);
        }
        return;
      }

      try {
        const { stream, usedBackFallback, resolvedFacing } =
          await acquireCameraWithBackDefault(null, facingMode);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setActiveIsFront(resolvedFacing === 'user');
        if (usedBackFallback) {
          setShowBackCamNotice(true);
        }
        const track = stream.getVideoTracks()[0];
        if (track) setActiveLabel(track.label || '');

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraState('active');
      } catch (err) {
        if (!cancelled) {
          const name =
            err instanceof DOMException || err instanceof Error ? err.name : '';
          setCameraState('unavailable');
          if (isCameraPermissionError(err)) {
            setCameraFailureReason('denied');
            setCameraMessage('Camera blocked. Allow camera in browser, or upload a photo.');
          } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            setCameraFailureReason('not-found');
            setCameraMessage('No camera found. Upload a receipt photo instead.');
          } else {
            setCameraFailureReason('unavailable');
            setCameraMessage('Camera could not start. Tap retry or upload a photo.');
          }
          setShowPermModal(true);
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [facingMode, open, previewDataUrl, retryCount]);

  if (!presence.shouldRender) return null;

  const shouldMirror = activeIsFront || isLikelyFrontCamera(activeLabel);

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const scale = Math.min(1, MAX_RECEIPT_IMAGE_WIDTH / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (shouldMirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', RECEIPT_JPEG_QUALITY);
    const thumbUrl = createThumbnailFromCanvas(canvas);
    setShutterFlashKey((k) => k + 1);
    setPreviewDataUrl(dataUrl);
    setPreviewThumbUrl(thumbUrl);
  };

  const handlePickFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const { imageDataUrl, thumbnailDataUrl } =
        await compressReceiptImageWithThumbnail(file);
      setPreviewDataUrl(imageDataUrl);
      setPreviewThumbUrl(thumbnailDataUrl);
    } catch {
      setCameraMessage('Could not read that photo.');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = (openToLog: boolean) => {
    if (!previewDataUrl) return;
    const nowTime = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const label = receiptName.trim() || `Delivery (${nowTime})`;
    onSaveReceipt(previewDataUrl, label, openToLog, previewThumbUrl ?? undefined);
    setPreviewDataUrl(null);
    setPreviewThumbUrl(null);
    setReceiptName('');
    onClose();
  };

  return (
    <>
    <div
      className={`fixed inset-0 z-[70] flex items-end sm:items-center wide-short:items-center justify-center p-0 sm:p-5 wide-short:p-3 ${
        presence.isClosing ? 'animate-backdrop-exit' : 'animate-backdrop-fade'
      }`}
      style={{ backgroundColor: 'rgba(18, 29, 52, 0.62)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Park receipt"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-[520px] wide-short:max-w-[660px] max-h-[92%] wide-short:max-h-[95%] flex flex-col rounded-t-3xl sm:rounded-2xl wide-short:rounded-2xl border shadow-2xl overflow-hidden ${
          presence.isClosing ? 'animate-sheet-exit' : 'animate-sheet-enter'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-3.5 xshort:px-4 xshort:py-2 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="min-w-0">
            <h2 className="type-heading font-extrabold" style={{ color: 'var(--text-primary)' }}>
              Park receipt
            </h2>
            <p className="type-sm truncate" style={{ color: 'var(--text-muted)' }}>
              {previewDataUrl ? 'Save photo and log items now or later' : 'Take a clear photo of the slip'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt camera"
            className="min-w-[44px] min-h-[44px] xshort:min-w-[36px] xshort:min-h-[36px] -mr-2 flex items-center justify-center rounded-xl hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer shrink-0"
            style={{ color: 'var(--text-primary)' }}
          >
            <X className="w-5 h-5 icon-x" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col">
          {!previewDataUrl ? (
            <div className="relative bg-[#1B2A4A] aspect-[4/3] max-h-[320px] short:max-h-[240px] xshort:max-h-[190px] wide-short:flex-1 wide-short:max-h-[220px] w-full shrink-0 flex items-center justify-center overflow-hidden">
              <video
                ref={videoRef}
                muted
                playsInline
                autoPlay
                className={`w-full h-full object-cover clinic-camera-reveal ${
                  cameraState === 'active' ? 'clinic-camera-active' : 'clinic-camera-hidden'
                } ${shouldMirror ? 'scale-x-[-1]' : ''}`}
              />

              {cameraState === 'starting' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center px-6">
                  <Camera className="w-8 h-8" style={{ color: '#F2B441' }} />
                  <p className="type-sm" style={{ color: '#FFFDF8' }}>
                    Opening camera...
                  </p>
                </div>
              )}

              {cameraState === 'unavailable' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-6">
                  <CameraOff className="w-8 h-8" style={{ color: '#F2B441' }} />
                  <p className="type-sm max-w-[30ch]" style={{ color: '#FFFDF8' }}>
                    {cameraMessage}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPermModal(true)}
                    className="min-h-[42px] px-4 rounded-xl type-sm font-semibold inline-flex items-center gap-1.5 clinic-transition-press cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Allow camera</span>
                  </button>
                </div>
              )}

              {cameraState === 'active' && (
                <button
                  type="button"
                  onClick={() => setFacingMode(shouldMirror ? 'environment' : 'user')}
                  className="absolute top-3 right-3 min-h-[40px] px-3 rounded-xl type-sm font-semibold inline-flex items-center gap-1.5 clinic-transition-press cursor-pointer"
                  style={{
                    backgroundColor: 'rgba(27, 42, 74, 0.78)',
                    color: '#FFFDF8',
                    backdropFilter: 'blur(6px)',
                  }}
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{shouldMirror ? 'Front' : 'Back'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="p-4 xshort:p-3 flex flex-col wide-short:grid wide-short:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] wide-short:items-center gap-3 wide-short:gap-4 animate-card-pop">
              <div className="relative rounded-xl overflow-hidden border bg-[#ECE4D3]" style={{ borderColor: 'var(--border-hairline)' }}>
                <img
                  src={previewDataUrl}
                  alt="Captured receipt preview"
                  className="w-full max-h-[260px] short:max-h-[200px] xshort:max-h-[180px] object-contain mx-auto block"
                />
                {shutterFlashKey > 0 && (
                  <div
                    key={shutterFlashKey}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[#FFFDF8] animate-shutter-flash"
                  />
                )}
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="receipt-note-input"
                  className="type-sm font-semibold block"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Short name (optional)
                </label>
                <input
                  id="receipt-note-input"
                  type="text"
                  value={receiptName}
                  onChange={(e) => setReceiptName(e.target.value)}
                  placeholder="Example: Morning gloves delivery"
                  className="w-full min-h-[46px] xshort:min-h-[40px] px-3.5 rounded-xl border type-body xshort:text-[14px] clinic-input"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div
          className="px-5 py-3.5 xshort:px-4 xshort:py-2 border-t shrink-0 pb-safe sm:pb-3.5 xshort:pb-2"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {!previewDataUrl ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[48px] xshort:min-h-[40px] px-4 rounded-xl border type-sm font-semibold inline-flex items-center justify-center gap-2 clinic-transition-press cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <ImageUp className="w-5 h-5" />
                <span>{busy ? 'Loading...' : 'Upload'}</span>
              </button>

              <button
                type="button"
                disabled={cameraState !== 'active'}
                onClick={handleCaptureFrame}
                className="flex-1 min-h-[48px] xshort:min-h-[40px] px-4 rounded-xl type-body xshort:text-[14px] font-semibold inline-flex items-center justify-center gap-2 clinic-cta disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--text-primary)',
                }}
              >
                <Camera className="w-5 h-5" />
                <span>Take photo</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                aria-label="Upload delivery receipt photo"
                onChange={(e) => {
                  void handlePickFile(e);
                }}
              />
            </div>
          ) : (
            <div className="flex flex-wrap min-[420px]:flex-nowrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewDataUrl(null);
                  setPreviewThumbUrl(null);
                }}
                className="min-h-[46px] xshort:min-h-[40px] px-3.5 rounded-xl border type-sm font-semibold inline-flex items-center justify-center gap-1.5 clinic-transition-press cursor-pointer shrink-0"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retake</span>
              </button>
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="flex-1 min-h-[46px] xshort:min-h-[40px] px-3 rounded-xl border type-sm font-semibold whitespace-nowrap clinic-transition-press cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                Park for later
              </button>
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="order-first min-[420px]:order-last w-full min-[420px]:w-auto min-[420px]:flex-1 min-h-[48px] xshort:min-h-[40px] px-3 rounded-xl type-sm font-semibold whitespace-nowrap clinic-cta cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--text-primary)',
                }}
              >
                Log items now
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
    <CameraPermissionModal
      open={showPermModal}
      reason={cameraFailureReason}
      message={cameraMessage}
      uploadLabel="Upload receipt photo"
      onAllowCamera={() => {
        setShowPermModal(false);
        setFacingMode('environment');
        setRetryCount((c) => c + 1);
      }}
      onUploadInstead={() => fileInputRef.current?.click()}
      onDismiss={() => setShowPermModal(false)}
    />
    <BackCameraNotice
      open={showBackCamNotice}
      onDismiss={() => setShowBackCamNotice(false)}
    />
    </>
  );
}
