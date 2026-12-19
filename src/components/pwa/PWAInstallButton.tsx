import { useState } from 'react';
import { Check, Download, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, isSafari, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl bg-[#E6F3EC] border border-[#246B47]/20 px-3.5 py-2.5 text-sm text-[#246B47] font-medium">
        <Check className="w-4 h-4 shrink-0" />
        <span>Installed on this device for offline use</span>
      </div>
    );
  }

  if (!isInstallable && !(isIOS && isSafari)) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void promptInstall();
          } else {
            setShowIOSGuide(true);
          }
        }}
        className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-[#1F4E8C] hover:bg-[#173D70] text-[#FFFDF8] text-sm font-semibold px-4 py-2.5 shadow-sm clinic-transition-press cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Add to home screen</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-[#1B2A4A]/45 p-4 animate-backdrop-dim-in"
          role="dialog"
          aria-modal="true"
          aria-label="Add to home screen instructions"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#FFFDF8] border border-[#E2D6BC] p-5 shadow-xl animate-card-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h3 className="font-display font-bold text-[#1B2A4A] text-base">
                  Install Orogo Stock
                </h3>
                <p className="text-sm text-[#526075] mt-0.5">
                  Open fast from your home screen, even without Wi-Fi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close instructions"
                className="w-9 h-9 -mr-1 -mt-1 flex items-center justify-center rounded-lg text-[#526075] hover:bg-[#F0E6CE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-3 text-sm text-[#1B2A4A]">
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#FEF3D6] text-[#9A5B00] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span className="flex items-center flex-wrap gap-1.5">
                  Tap the <Share className="w-4 h-4 text-[#1F4E8C] inline" /> <strong>Share</strong> button in Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#FEF3D6] text-[#9A5B00] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span className="flex items-center flex-wrap gap-1.5">
                  Scroll down and tap <PlusSquare className="w-4 h-4 text-[#1F4E8C] inline" /> <strong>Add to Home Screen</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#F2B441] hover:bg-[#E2A22E] text-[#1B2A4A] font-semibold text-sm clinic-transition-press cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
