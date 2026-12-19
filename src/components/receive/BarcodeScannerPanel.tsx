import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Camera,
  CameraOff,
  ImageUp,
  Link2,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import type { IScannerControls } from '@zxing/browser';
import {
  SCAN_COOLDOWN_MS,
  TEST_BARCODES,
  TRACKING_UNITS,
} from '../../constants/config';
import { useClinicActions, useClinicData } from '../../context/ClinicContext';
import { useBackdropPause } from '../../hooks/useAdaptiveMotion';
import type { TrackingUnit } from '../../types/inventory';
import { playScanBeep } from '../../utils/audioFeedback';
import {
  acquireCameraWithBackDefault,
  isCameraPermissionError,
  isLikelyFrontCamera,
  type CameraFacing,
} from '../../utils/cameraFallback';
import { findItemByBarcode } from '../../utils/inventoryMath';
import { BackCameraNotice } from './BackCameraNotice';
import {
  CameraPermissionModal,
  type CameraFailureReason,
} from './CameraPermissionModal';

const PREFERRED_BARCODE_FORMATS = [
  'ean_13',
  'ean_8',
  'code_128',
  'code_39',
  'upc_a',
  'upc_e',
  'qr_code',
] as const;

interface DetectedBarcode {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect: (
    source: HTMLVideoElement | ImageBitmap | HTMLImageElement | HTMLCanvasElement
  ) => Promise<DetectedBarcode[]>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

async function createNativeBarcodeDetector(): Promise<NativeBarcodeDetector | null> {
  if (typeof window === 'undefined') return null;
  const DetectorCtor = (
    window as Window & { BarcodeDetector?: NativeBarcodeDetectorConstructor }
  ).BarcodeDetector;
  if (!DetectorCtor) return null;

  try {
    if (typeof DetectorCtor.getSupportedFormats === 'function') {
      const supported = await DetectorCtor.getSupportedFormats();
      const matched = PREFERRED_BARCODE_FORMATS.filter((fmt) =>
        supported.includes(fmt)
      );
      if (matched.length === 0) return null;
      return new DetectorCtor({ formats: [...matched] });
    }
    return new DetectorCtor({ formats: [...PREFERRED_BARCODE_FORMATS] });
  } catch {
    return null;
  }
}

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
}

interface BarcodeScannerPanelProps {
  mode: 'receive' | 'shelf' | 'link' | 'demo';
  fullView?: boolean;
  extraContent?: ReactNode;
  onClose: () => void;
  onScanMatched?: (itemId: string, barcode: string) => void;
  onBarcodeCaptured?: (barcode: string) => void;
}

export function BarcodeScannerPanel({
  mode,
  fullView = false,
  extraContent,
  onClose,
  onScanMatched,
  onBarcodeCaptured,
}: BarcodeScannerPanelProps) {
  const { items, itemsById, sections, settings } = useClinicData();
  const { addToBatch, linkBarcode, createItem, showNotice } = useClinicActions();
  useBackdropPause(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const lastScanMapRef = useRef<Map<string, number>>(new Map());
  const controlsRef = useRef<IScannerControls | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectRafRef = useRef<number | null>(null);
  const unknownPromptRef = useRef<HTMLDivElement | null>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'unavailable'>('starting');
  const [cameraMessage, setCameraMessage] = useState('');
  const [devices, setDevices] = useState<CameraDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<CameraFacing>('environment');
  const [activeIsFront, setActiveIsFront] = useState(false);
  const [showBackCamNotice, setShowBackCamNotice] = useState(false);
  const [showPermModal, setShowPermModal] = useState(false);
  const [cameraFailureReason, setCameraFailureReason] =
    useState<CameraFailureReason>('unavailable');
  const [activeDeviceLabel, setActiveDeviceLabel] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  const [pulseKey, setPulseKey] = useState(0);
  const [lastScannedLabel, setLastScannedLabel] = useState('');
  const [cooldownHint, setCooldownHint] = useState('');
  const [photoScanStatus, setPhotoScanStatus] = useState('');

  // Unknown barcode prompt
  const [unknownBarcode, setUnknownBarcode] = useState<string | null>(null);
  const [selectedLinkItemId, setSelectedLinkItemId] = useState<string>(() => items[0]?.id ?? '');
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSectionId, setNewSectionId] = useState<string>(() => sections[0]?.id ?? 'pharmacy');
  const [newUnit, setNewUnit] = useState<TrackingUnit>('box');

  useEffect(() => {
    if (unknownBarcode && unknownPromptRef.current) {
      unknownPromptRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [unknownBarcode]);

  const processBarcode = useCallback(
    (rawCode: string, bypassCooldown = false) => {
      const code = rawCode.trim();
      if (!code) return;

      const now = Date.now();
      const lastTime = lastScanMapRef.current.get(code) ?? 0;
      if (!bypassCooldown && now - lastTime < SCAN_COOLDOWN_MS) {
        setCooldownHint('Wait 1 second.');
        window.setTimeout(() => setCooldownHint(''), 900);
        return;
      }
      lastScanMapRef.current.set(code, now);

      if (mode === 'link' && onBarcodeCaptured) {
        playScanBeep(settings.soundEnabled);
        setPulseKey((k) => k + 1);
        onBarcodeCaptured(code);
        return;
      }

      const matched = findItemByBarcode(items, code);
      if (matched) {
        playScanBeep(settings.soundEnabled);
        setPulseKey((k) => k + 1);
        setCooldownHint('');
        setUnknownBarcode(null);
        setLastScannedLabel(matched.name);
        if (mode === 'demo') {
          showNotice(`Demo scan matched: ${matched.name}`, 'ok');
          return;
        }
        if (onScanMatched) {
          onScanMatched(matched.id, code);
        } else {
          addToBatch(matched.id, 1);
          showNotice(`Added +1 ${matched.name}`, 'ok');
        }
      } else {
        playScanBeep(settings.soundEnabled);
        setPulseKey((k) => k + 1);
        if (mode === 'demo') {
          setLastScannedLabel(`New code: ${code}`);
          showNotice(`Demo read barcode ${code}`, 'info');
          return;
        }
        setUnknownBarcode(code);
        setSelectedLinkItemId(items[0]?.id ?? '');
        setCreatingNew(false);
        setNewName('');
      }
    },
    [addToBatch, items, mode, onBarcodeCaptured, onScanMatched, settings.soundEnabled, showNotice]
  );

  const processBarcodeRef = useRef(processBarcode);
  useEffect(() => {
    processBarcodeRef.current = processBarcode;
  }, [processBarcode]);

  // Start live camera + native BarcodeDetector first, with lazy ZXing fallback
  useEffect(() => {
    let cancelled = false;

    const cleanup = () => {
      if (detectRafRef.current !== null) {
        window.cancelAnimationFrame(detectRafRef.current);
        detectRafRef.current = null;
      }
      if (controlsRef.current) {
        try {
          controlsRef.current.stop();
        } catch {
          // Ignore stop errors
        }
        controlsRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    async function startCamera() {
      cleanup();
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
          setCameraMessage('No camera here. Use photo scan or search.');
          setShowPermModal(true);
        }
        return;
      }

      try {
        const { stream, usedBackFallback, resolvedFacing } =
          await acquireCameraWithBackDefault(selectedDeviceId, facingMode);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        setActiveIsFront(resolvedFacing === 'user');
        if (usedBackFallback) {
          setShowBackCamNotice(true);
        }
        const activeTrack = stream.getVideoTracks()[0];
        if (activeTrack) {
          setActiveDeviceLabel(activeTrack.label || '');
        }

        const videoEl = videoRef.current;
        if (!videoEl) return;

        videoEl.srcObject = stream;
        videoEl.setAttribute('playsinline', 'true');
        await videoEl.play().catch(() => undefined);

        // Enumerate devices after permission is granted so labels appear on Mac/iOS/Android
        try {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = allDevices
            .filter((d) => d.kind === 'videoinput')
            .map((d, idx) => ({
              deviceId: d.deviceId,
              label: d.label || `Camera ${idx + 1}`,
            }));
          if (!cancelled) {
            setDevices(videoInputs);
          }
        } catch {
          // Device enumeration optional
        }

        if (!cancelled) {
          setCameraState('active');
        }

        const nativeDetector = await createNativeBarcodeDetector();
        if (cancelled) return;

        if (nativeDetector) {
          let lastAttemptAt = 0;
          let detecting = false;
          const scanLoop = (now: number) => {
            if (cancelled) return;
            detectRafRef.current = window.requestAnimationFrame(scanLoop);
            if (detecting || now - lastAttemptAt < 180) return;
            if (videoEl.readyState < 2 || videoEl.videoWidth === 0) return;
            lastAttemptAt = now;
            detecting = true;
            nativeDetector
              .detect(videoEl)
              .then((barcodes) => {
                if (cancelled || !barcodes.length) return;
                const value = barcodes[0]?.rawValue?.trim();
                if (value) {
                  processBarcodeRef.current(value);
                }
              })
              .catch(() => {
                // Ignore transient frame decode errors
              })
              .finally(() => {
                detecting = false;
              });
          };
          detectRafRef.current = window.requestAnimationFrame(scanLoop);
          return;
        }

        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (cancelled) return;

        const reader = new BrowserMultiFormatReader(undefined, {
          delayBetweenScanAttempts: 180,
          delayBetweenScanSuccess: SCAN_COOLDOWN_MS,
        });

        const controls = await reader.decodeFromStream(stream, videoEl, (result) => {
          if (cancelled || !result) return;
          const text = result.getText();
          if (text) {
            processBarcodeRef.current(text);
          }
        });

        if (cancelled) {
          controls.stop();
        } else {
          controlsRef.current = controls;
        }
      } catch (err) {
        if (!cancelled) {
          const name =
            err instanceof DOMException || err instanceof Error ? err.name : '';
          setCameraState('unavailable');
          if (isCameraPermissionError(err)) {
            setCameraFailureReason('denied');
            setCameraMessage('Camera blocked. Allow camera in browser, or scan a photo.');
          } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            setCameraFailureReason('not-found');
            setCameraMessage('No camera found. Use photo scan or test buttons below.');
          } else {
            setCameraFailureReason('unavailable');
            setCameraMessage('Camera could not start. Tap retry or scan a photo.');
          }
          setShowPermModal(true);
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [facingMode, retryCount, selectedDeviceId]);

  const shouldMirror =
    activeIsFront || isLikelyFrontCamera(activeDeviceLabel);

  const handleSwitchCamera = () => {
    if (devices.length > 1) {
      const currentIdx = selectedDeviceId
        ? devices.findIndex((d) => d.deviceId === selectedDeviceId)
        : devices.findIndex((d) => d.label === activeDeviceLabel);
      const nextIdx = (currentIdx + 1) % devices.length;
      setSelectedDeviceId(devices[nextIdx].deviceId);
      setFacingMode(isLikelyFrontCamera(devices[nextIdx].label) ? 'user' : 'environment');
    } else {
      const nextFacing: CameraFacing = shouldMirror ? 'environment' : 'user';
      setSelectedDeviceId(null);
      if (nextFacing === facingMode) {
        setRetryCount((c) => c + 1);
      } else {
        setFacingMode(nextFacing);
      }
    }
  };

  const handleScanImageFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setPhotoScanStatus('Reading photo...');
    const nativeDetector = await createNativeBarcodeDetector();
    if (nativeDetector && typeof createImageBitmap === 'function') {
      let bitmap: ImageBitmap | null = null;
      try {
        bitmap = await createImageBitmap(file);
        const barcodes = await nativeDetector.detect(bitmap);
        const nativeText = barcodes[0]?.rawValue?.trim();
        if (nativeText) {
          setPhotoScanStatus('');
          processBarcode(nativeText, true);
          return;
        }
      } catch {
        // Fall through to ZXing photo decode
      } finally {
        bitmap?.close();
      }
    }

    const url = URL.createObjectURL(file);
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      const reader = new BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(url);
      const text = result.getText();
      if (text) {
        setPhotoScanStatus('');
        processBarcode(text, true);
      } else {
        setPhotoScanStatus('No code found in photo.');
      }
    } catch {
      setPhotoScanStatus('No QR or barcode found. Try a closer photo.');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleConfirmLink = () => {
    if (!unknownBarcode || !selectedLinkItemId) return;
    const target = itemsById.get(selectedLinkItemId);
    if (!target) return;
    linkBarcode(target.id, unknownBarcode);
    if (onScanMatched) {
      onScanMatched(target.id, unknownBarcode);
    } else {
      addToBatch(target.id, 1);
      showNotice(`Linked to ${target.name} (+1)`, 'ok');
    }
    setLastScannedLabel(target.name);
    setUnknownBarcode(null);
  };

  const handleCreateAndLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unknownBarcode || !newName.trim()) return;
    const created = createItem({
      name: newName.trim(),
      sectionId: newSectionId,
      unit: newUnit,
      quantity: 0,
      minThreshold: settings.defaultMinThreshold,
      barcodes: [unknownBarcode],
    });
    if (onScanMatched) {
      onScanMatched(created.id, unknownBarcode);
    } else {
      addToBatch(created.id, 1);
    }
    setLastScannedLabel(created.name);
    setUnknownBarcode(null);
    setCreatingNew(false);
  };

  return (
    <div
      className={`${
        fullView
          ? 'flex flex-col shrink-0 wide-short:grid wide-short:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] wide-short:flex-1 wide-short:min-h-0 wide-short:overflow-hidden'
          : 'rounded-xl border overflow-hidden animate-slide-down'
      }`}
      style={{
        backgroundColor: 'var(--bg-surface-subtle)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Inline header (when embedded in ItemFormSheet) */}
      {!fullView && (
        <div
          className="flex items-center justify-between px-4 py-2.5 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="type-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {mode === 'link' ? 'Scan to link' : 'Scan box'}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleSwitchCamera}
              aria-label="Switch camera"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg hover:bg-[#E2D6BC]/60 clinic-transition-press cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close scanner"
              className="min-w-[38px] min-h-[38px] -mr-1.5 flex items-center justify-center rounded-lg hover:bg-[#E2D6BC]/60 clinic-transition-press clinic-icon-close cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <X className="w-5 h-5 icon-x" />
            </button>
          </div>
        </div>
      )}

      {/* Left pane in wide-short fullView: viewfinder + camera switcher */}
      <div className={fullView ? 'flex flex-col min-h-0 wide-short:border-r' : ''} style={fullView ? { borderColor: 'var(--border-hairline)' } : undefined}>
      {/* Camera viewfinder */}
      <div
        className={`relative shrink-0 bg-[#1B2A4A] w-full flex items-center justify-center overflow-hidden ${
          fullView
            ? 'h-[240px] sm:h-[268px] tablet-portrait:h-[260px] short:h-[210px] wide-short:h-auto wide-short:flex-1 wide-short:min-h-[150px]'
            : 'aspect-[16/10] max-h-[230px] xshort:max-h-[140px]'
        }`}
      >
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
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center gap-3">
            <Camera className="w-8 h-8 opacity-80" style={{ color: '#F2B441' }} />
            <p className="type-sm font-medium" style={{ color: '#FFFDF8' }}>
              Opening camera...
            </p>
          </div>
        )}

        {cameraState === 'unavailable' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center gap-3">
            <CameraOff className="w-8 h-8" style={{ color: '#F2B441' }} />
            <p className="type-sm max-w-[32ch]" style={{ color: '#FFFDF8' }}>
              {cameraMessage}
            </p>
            <div className="flex items-center gap-2 pt-1">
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
          </div>
        )}

        {/* Active QR & barcode target frame */}
        {cameraState === 'active' && (
          <>
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
              aria-hidden="true"
            >
              <div
                className={`relative border-2 rounded-2xl overflow-hidden ${
                  fullView
                    ? 'w-[62%] max-w-[240px] h-[62%] max-h-[168px]'
                    : 'w-[70%] max-w-[220px] h-[66%] max-h-[150px]'
                }`}
                style={{
                  borderColor: 'rgba(242, 180, 65, 0.92)',
                  boxShadow: '0 0 0 9999px rgba(18, 29, 52, 0.3)',
                }}
              >
                <span
                  className="block w-full h-[2.5px] animate-scanner-sweep"
                  style={{
                    background: 'linear-gradient(90deg, transparent, #F2B441, transparent)',
                    boxShadow: '0 0 10px rgba(242, 180, 65, 0.85)',
                  }}
                />
              </div>
            </div>

            {/* Camera flip overlay control */}
            <div className="absolute top-2.5 right-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={handleSwitchCamera}
                className="min-h-[34px] px-2.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 clinic-transition-press cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'rgba(27, 42, 74, 0.82)',
                  color: '#FFFDF8',
                  backdropFilter: 'blur(6px)',
                }}
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>{shouldMirror ? 'Front cam' : 'Back cam'}</span>
              </button>
            </div>
          </>
        )}

        {pulseKey > 0 && (
          <div
            key={pulseKey}
            className="pointer-events-none absolute inset-0 border-4 scan-confirm-pulse"
            style={{
              borderColor: 'var(--status-ok)',
              backgroundColor: 'rgba(36, 107, 71, 0.22)',
            }}
          />
        )}

        {(lastScannedLabel || cooldownHint) && (
          <div
            key={`${pulseKey}-${cooldownHint}`}
            className="absolute bottom-3 left-4 right-4 px-3.5 py-2 rounded-xl type-sm font-semibold text-center animate-card-pop"
            style={{
              backgroundColor: cooldownHint
                ? 'rgba(154, 91, 0, 0.94)'
                : 'rgba(36, 107, 71, 0.94)',
              color: '#FFFDF8',
            }}
          >
            {cooldownHint || `Scanned: ${lastScannedLabel}`}
          </div>
        )}
      </div>

      {/* Camera switcher row + Scan photo fallback */}
      <div
        className={`px-4 sm:px-5 py-2.5 xshort:py-2 border-b ${fullView ? 'wide-short:border-b-0' : ''} flex items-center justify-between gap-2 flex-wrap shrink-0`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {devices.length > 1 ? (
          <select
            aria-label="Choose camera"
            value={selectedDeviceId ?? ''}
            onChange={(e) => {
              const nextId = e.target.value || null;
              setSelectedDeviceId(nextId);
              const match = devices.find((d) => d.deviceId === nextId);
              if (match) {
                setFacingMode(isLikelyFrontCamera(match.label) ? 'user' : 'environment');
              }
            }}
            className="flex-1 min-w-[140px] min-h-[40px] xshort:min-h-[36px] px-3 rounded-xl border type-sm font-medium clinic-input"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            {devices.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label}
              </option>
            ))}
          </select>
        ) : (
          <button
            type="button"
            onClick={handleSwitchCamera}
            className="min-h-[40px] xshort:min-h-[36px] px-3 rounded-xl border type-sm font-semibold inline-flex items-center gap-1.5 clinic-transition-press cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Flip camera</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => photoInputRef.current?.click()}
          className="min-h-[40px] xshort:min-h-[36px] px-3 rounded-xl border type-sm font-semibold inline-flex items-center gap-1.5 clinic-transition-press cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--accent-secondary)',
          }}
        >
          <ImageUp className="w-4 h-4" />
          <span>Scan photo</span>
        </button>

        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Scan barcode or QR code from photo"
          onChange={(e) => {
            void handleScanImageFile(e);
          }}
        />

        {photoScanStatus && (
          <p className="w-full type-sm" style={{ color: 'var(--text-muted)' }}>
            {photoScanStatus}
          </p>
        )}
      </div>
      </div>

      {/* Right pane in wide-short fullView: unknown barcode prompt, sample buttons, and scanned batch */}
      <div className={fullView ? 'flex flex-col min-h-0 wide-short:overflow-y-auto wide-short:overscroll-contain' : ''}>
      {/* Unknown barcode inline prompt */}
      {unknownBarcode && (
        <div
          ref={unknownPromptRef}
          className="mx-4 sm:mx-5 my-3 p-3.5 rounded-xl border space-y-3 animate-card-pop shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="type-body font-bold" style={{ color: 'var(--text-primary)' }}>
                New code ({unknownBarcode})
              </p>
              <p className="type-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Link this code to an item.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setUnknownBarcode(null);
                setCreatingNew(false);
              }}
              aria-label="Dismiss new code prompt"
              className="min-w-[36px] min-h-[36px] -mr-1.5 -mt-1 flex items-center justify-center rounded-lg hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4 icon-x" />
            </button>
          </div>

          {!creatingNew ? (
            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="Choose item to link"
                  value={selectedLinkItemId}
                  onChange={(e) => setSelectedLinkItemId(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-lg border type-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleConfirmLink}
                  className="min-h-[44px] px-4 rounded-lg type-sm font-semibold flex items-center justify-center gap-1.5 clinic-transition-press cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-secondary)',
                    color: '#FFFDF8',
                  }}
                >
                  <Link2 className="w-4 h-4" />
                  <span>Link</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setCreatingNew(true)}
                className="min-h-[40px] type-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{ color: 'var(--accent-secondary)' }}
              >
                <Plus className="w-4 h-4" />
                <span>Create new item</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleCreateAndLink} className="space-y-2.5">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Item name"
                aria-label="New item name"
                className="w-full min-h-[44px] px-3 rounded-lg border type-body"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Shelf section"
                  value={newSectionId}
                  onChange={(e) => setNewSectionId(e.target.value)}
                  className="min-h-[44px] px-3 rounded-lg border type-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Tracking unit"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value as TrackingUnit)}
                  className="min-h-[44px] px-3 rounded-lg border type-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {TRACKING_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-4 rounded-lg type-sm font-semibold clinic-transition-press cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Save & add +1
                </button>
                <button
                  type="button"
                  onClick={() => setCreatingNew(false)}
                  className="min-h-[44px] px-4 rounded-lg type-sm font-semibold cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Compact test scan bar */}
      <div className="px-4 sm:px-5 py-2.5 sm:py-3 space-y-2">
        <p className="type-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
          {mode === 'demo' ? 'Try a sample scan' : 'No barcode handy? Try a sample'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => processBarcode(TEST_BARCODES.surgicalGloves)}
            className="min-h-[40px] px-3 py-1.5 rounded-lg border type-sm font-medium clinic-transition-press cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            Gloves
          </button>
          <button
            type="button"
            onClick={() => processBarcode(TEST_BARCODES.betadine)}
            className="min-h-[40px] px-3 py-1.5 rounded-lg border type-sm font-medium clinic-transition-press cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            Betadine
          </button>
          {mode !== 'link' && mode !== 'demo' && (
            <button
              type="button"
              onClick={() => processBarcode(TEST_BARCODES.unregistered)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border type-sm font-medium clinic-transition-press cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              New code
            </button>
          )}
        </div>
      </div>
      {extraContent}
      </div>
      <CameraPermissionModal
        open={showPermModal}
        reason={cameraFailureReason}
        message={cameraMessage}
        uploadLabel="Scan photo instead"
        onAllowCamera={() => {
          setShowPermModal(false);
          setSelectedDeviceId(null);
          setFacingMode('environment');
          setRetryCount((c) => c + 1);
        }}
        onUploadInstead={() => photoInputRef.current?.click()}
        onDismiss={() => setShowPermModal(false)}
      />
      <BackCameraNotice
        open={showBackCamNotice}
        onDismiss={() => setShowBackCamNotice(false)}
      />
    </div>
  );
}
