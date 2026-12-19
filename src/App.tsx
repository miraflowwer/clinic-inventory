/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense } from 'react';
import { AppShell } from './components/layout/AppShell';
import { ClinicProvider, useClinicUI } from './context/ClinicContext';
import { useAdaptiveMotion } from './hooks/useAdaptiveMotion';

const PinUnlockScreen = lazy(() =>
  import('./components/auth/PinUnlockScreen').then((m) => ({ default: m.PinUnlockScreen }))
);
const ControlledDemoTour = lazy(() =>
  import('./components/demo/ControlledDemoTour').then((m) => ({ default: m.ControlledDemoTour }))
);
const PreviewInfoModal = lazy(() =>
  import('./components/layout/PreviewInfoModal').then((m) => ({ default: m.PreviewInfoModal }))
);
const WaitingQueueDrawer = lazy(() =>
  import('./components/receive/WaitingQueueDrawer').then((m) => ({ default: m.WaitingQueueDrawer }))
);
const SettingsSheet = lazy(() =>
  import('./components/settings/SettingsSheet').then((m) => ({ default: m.SettingsSheet }))
);

function ClinicAppContent() {
  useAdaptiveMotion();
  const {
    isLocked,
    isWaitingQueueOpen,
    isDemoActive,
    isSettingsOpen,
    isPreviewInfoOpen,
  } = useClinicUI();

  if (isLocked) {
    return (
      <Suspense fallback={null}>
        <PinUnlockScreen />
      </Suspense>
    );
  }

  return (
    <AppShell>
      <Suspense fallback={null}>
        {isWaitingQueueOpen && <WaitingQueueDrawer />}
        {isDemoActive && <ControlledDemoTour />}
        {isSettingsOpen && <SettingsSheet />}
        {isPreviewInfoOpen && <PreviewInfoModal />}
      </Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <ClinicProvider>
      <ClinicAppContent />
    </ClinicProvider>
  );
}
