import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCameraConstraintSteps,
  isBackCameraTrack,
  isLikelyFrontCamera,
} from './cameraFallback';

test('isLikelyFrontCamera recognizes laptop webcams and front cameras', () => {
  assert.equal(isLikelyFrontCamera('FaceTime HD Camera (Built-in)'), true);
  assert.equal(isLikelyFrontCamera('Front Camera'), true);
  assert.equal(isLikelyFrontCamera('Integrated Webcam'), true);
  assert.equal(isLikelyFrontCamera('Back Triple Camera'), false);
  assert.equal(isLikelyFrontCamera('camera2 0, facing back'), false);
});

test('isBackCameraTrack respects track facingMode before label fallback', () => {
  assert.equal(isBackCameraTrack('Camera 1', 'environment'), true);
  assert.equal(isBackCameraTrack('Camera 1', 'user'), false);
  assert.equal(isBackCameraTrack('FaceTime HD Camera', undefined), false);
  assert.equal(isBackCameraTrack('Rear Camera', undefined), true);
  assert.equal(isBackCameraTrack('', undefined), true);
});

test('buildCameraConstraintSteps tries strict environment camera before falling back', () => {
  const steps = buildCameraConstraintSteps(null, 'environment');
  assert.ok(steps.length >= 3);
  const firstVideo = steps[0].constraints.video as MediaTrackConstraints;
  assert.deepEqual(firstVideo.facingMode, { exact: 'environment' });
  assert.equal(steps[0].isFallbackFromBack, false);
  assert.equal(steps[steps.length - 1].isFallbackFromBack, true);

  const userSteps = buildCameraConstraintSteps(null, 'user');
  assert.equal(userSteps.every((s) => !s.isFallbackFromBack), true);
});
