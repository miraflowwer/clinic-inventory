export type CameraFacing = 'environment' | 'user';

export interface CameraStreamResult {
  stream: MediaStream;
  /** True when the user asked for the back camera, but the device fell back to another camera. */
  usedBackFallback: boolean;
  resolvedFacing: CameraFacing;
}

export function isLikelyFrontCamera(label: string): boolean {
  const lower = label.toLowerCase();
  return (
    lower.includes('front') ||
    lower.includes('user') ||
    lower.includes('facetime') ||
    lower.includes('selfie') ||
    lower.includes('webcam') ||
    lower.includes('built-in') ||
    lower.includes('integrated')
  );
}

/**
 * Determines whether the acquired video track actually satisfies a back-camera request.
 */
export function isBackCameraTrack(
  label: string,
  trackFacingMode?: string
): boolean {
  if (trackFacingMode === 'environment') return true;
  if (trackFacingMode === 'user') return false;
  if (!label.trim()) return true;
  return !isLikelyFrontCamera(label);
}

/**
 * Builds ordered getUserMedia attempts.
 * When requesting the back camera (environment), tries strict `exact: 'environment'` first
 * so we know reliably whether a back camera exists before falling back.
 */
export function buildCameraConstraintSteps(
  deviceId: string | null,
  facingMode: CameraFacing
): { constraints: MediaStreamConstraints; isFallbackFromBack: boolean }[] {
  if (deviceId) {
    return [
      {
        constraints: {
          video: {
            deviceId: { exact: deviceId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        },
        isFallbackFromBack: false,
      },
      {
        constraints: {
          video: { deviceId: { exact: deviceId } },
          audio: false,
        },
        isFallbackFromBack: false,
      },
    ];
  }

  if (facingMode === 'environment') {
    return [
      {
        constraints: {
          video: {
            facingMode: { exact: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        },
        isFallbackFromBack: false,
      },
      {
        constraints: {
          video: { facingMode: { exact: 'environment' } },
          audio: false,
        },
        isFallbackFromBack: false,
      },
      {
        constraints: {
          video: {
            facingMode: { ideal: 'user' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        },
        isFallbackFromBack: true,
      },
      {
        constraints: {
          video: true,
          audio: false,
        },
        isFallbackFromBack: true,
      },
    ];
  }

  return [
    {
      constraints: {
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      },
      isFallbackFromBack: false,
    },
    {
      constraints: {
        video: true,
        audio: false,
      },
      isFallbackFromBack: false,
    },
  ];
}

export function isCameraPermissionError(err: unknown): boolean {
  const name =
    err instanceof DOMException || err instanceof Error ? err.name : '';
  return (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    name === 'SecurityError'
  );
}

export async function acquireCameraWithBackDefault(
  deviceId: string | null,
  facingMode: CameraFacing
): Promise<CameraStreamResult> {
  const steps = buildCameraConstraintSteps(deviceId, facingMode);
  let lastError: unknown = null;

  for (const step of steps) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(step.constraints);
      const track = stream.getVideoTracks()[0];
      const trackLabel = track?.label ?? '';
      const trackFacing =
        typeof track?.getSettings === 'function'
          ? track.getSettings().facingMode
          : undefined;

      const requestedBack = !deviceId && facingMode === 'environment';
      const usedBackFallback =
        requestedBack &&
        (step.isFallbackFromBack || !isBackCameraTrack(trackLabel, trackFacing));

      const resolvedFacing: CameraFacing = usedBackFallback
        ? 'user'
        : isBackCameraTrack(trackLabel, trackFacing)
          ? 'environment'
          : 'user';

      return { stream, usedBackFallback, resolvedFacing };
    } catch (err) {
      lastError = err;
      if (isCameraPermissionError(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Camera unavailable');
}
