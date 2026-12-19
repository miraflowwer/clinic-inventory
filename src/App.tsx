/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PinUnlockScreen } from './components/auth/PinUnlockScreen';
import { ControlledDemoTour } from './components/demo/ControlledDemoTour';
import { AppShell } from './components/layout/AppShell';
import { PreviewInfoModal } from './components/layout/PreviewInfoModal';
import { WaitingQueueDrawer } from './components/receive/WaitingQueueDrawer';
import { SettingsSheet } from './components/settings/SettingsSheet';
import { ClinicProvider, useClinic } from './context/ClinicContext';

function ClinicAppContent() {
  const { isLocked } = useClinic();

  if (isLocked) {
    return <PinUnlockScreen />;
  }

  return (
    <AppShell>
      <WaitingQueueDrawer />
      <ControlledDemoTour />
      <SettingsSheet />
      <PreviewInfoModal />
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
