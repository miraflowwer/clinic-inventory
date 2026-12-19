import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[76px] min-[900px]:bottom-4 left-1/2 -translate-x-1/2 z-[60] max-w-[calc(100vw-2rem)] flex items-center gap-2 rounded-full bg-[#FEF3D6] border border-[#9A5B00]/30 text-[#9A5B00] px-3.5 py-1.5 shadow-sm text-xs font-semibold pointer-events-none animate-slide-down"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">Offline mode · Changes saved on this device</span>
    </div>
  );
}
