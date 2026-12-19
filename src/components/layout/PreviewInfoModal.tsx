import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Mail, X } from 'lucide-react';
import { useClinic } from '../../context/ClinicContext';
import type { InfoModalTab } from '../../types/inventory';
import { MOTION_DURATIONS } from '../../utils/motion';
import { SlidingSegmentIndicator } from '../ui/SlidingSegmentIndicator';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

const CONTACT_EMAIL = 'devflowwer@gmail.com';

const INFO_TABS: { id: InfoModalTab; label: string }[] = [
  { id: 'about', label: 'About' },
  { id: 'faq', label: 'FAQ' },
  { id: 'terms', label: 'Terms' },
  { id: 'contact', label: 'Contact' },
];

const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: 'Are the stock counts, suppliers, and delivery slips real?',
    a: 'No. Every item count, expiry date, barcode sample, and delivery slip photo in this public preview is sample data created to show how morning shifts run inside the app.',
  },
  {
    q: 'Does it need internet, accounts, or a cloud server?',
    a: 'No. All inventory counts live in your browser using localStorage, and delivery receipt photos save offline in IndexedDB. There are no logins or separate pharmacist/nurse accounts that could interrupt a busy 6:00 AM–12:00 PM shift.',
  },
  {
    q: 'How are duplicate products with different expiry dates handled?',
    a: 'Each supply keeps one clean item card with an optional expiry batch breakdown inside it. When stock goes down during a Shelf check, counts deduct from the earliest expiring batch first (FEFO). Expiration dates stay strictly optional.',
  },
  {
    q: 'Why does the camera ask for permission and sometimes switch cameras?',
    a: 'All barcode scanning and receipt photos stay strictly on your device in browser memory. The app tries the back camera first for boxes and paper slips; if permission is denied it prompts you to allow access or upload a photo, and if a laptop or device has no back camera it notifies you before using the front camera.',
  },
  {
    q: 'How does the clinic send restock orders without an integration?',
    a: 'The Restock list auto-groups out-of-stock, running low, and expiring soon items into a plain-text message ready for one-tap copy and paste into Messenger or Viber.',
  },
];

export function PreviewInfoModal() {
  const { infoModalTab, setInfoModalTab } = useClinic();
  const [copiedEmail, setCopiedEmail] = useState(false);
  const isOpen = infoModalTab !== null;
  const presence = useAnimatedPresence(isOpen, MOTION_DURATIONS.sheetExit);
  const tabRef = useRef<HTMLDivElement | null>(null);
  const lastTabRef = useRef<InfoModalTab>('about');

  if (infoModalTab) {
    lastTabRef.current = infoModalTab;
  }
  const activeTab: InfoModalTab = infoModalTab ?? lastTabRef.current;
  const activeIndex = INFO_TABS.findIndex((t) => t.id === activeTab);

  if (!presence.shouldRender || typeof document === 'undefined') return null;

  const titleByTab: Record<InfoModalTab, string> = {
    about: 'About this demo',
    faq: 'Frequently asked questions',
    terms: 'Terms of Service',
    contact: 'Contact',
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = CONTACT_EMAIL;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2200);
    }
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-[75] flex items-end sm:items-stretch wide-short:items-stretch justify-center sm:justify-end wide-short:justify-end p-0 overflow-hidden ${
        presence.isClosing ? 'animate-backdrop-dim-out' : 'animate-backdrop-dim-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={titleByTab[activeTab]}
      onClick={() => setInfoModalTab(null)}
    >
      <div
        className={`w-full sm:max-w-[460px] wide-short:max-w-[440px] max-h-[90%] sm:h-full sm:max-h-full wide-short:h-full wide-short:max-h-full flex flex-col rounded-t-3xl sm:rounded-none sm:rounded-l-2xl wide-short:rounded-none wide-short:rounded-l-2xl border-t sm:border-t-0 sm:border-l wide-short:border-t-0 wide-short:border-l shadow-2xl overflow-hidden ${
          presence.isClosing ? 'animate-settings-exit' : 'animate-settings-enter'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 pt-4 pb-3 xshort:px-4 xshort:pt-2.5 xshort:pb-2 border-b space-y-3 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12px] font-semibold" style={{ color: 'var(--accent-secondary)' }}>
                Orogo Surgical Medical Clinic · Public preview
              </p>
              <h2 className="type-heading font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>
                {titleByTab[activeTab]}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setInfoModalTab(null)}
              aria-label="Close information drawer"
              className="min-w-[40px] min-h-[40px] xshort:min-w-[36px] xshort:min-h-[36px] -mr-2 flex items-center justify-center rounded-xl hover:bg-[#F0E6CE] transition-colors duration-150 cursor-pointer shrink-0"
              style={{ color: 'var(--text-primary)' }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            ref={tabRef}
            className="relative grid grid-cols-4 gap-1 p-1 rounded-xl"
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          >
            <SlidingSegmentIndicator
              activeIndex={activeIndex}
              containerRef={tabRef}
              pillClassName="rounded-lg"
              pillStyle={{
                backgroundColor: 'var(--bg-surface)',
                boxShadow: '0 1px 4px rgba(27,42,74,0.1)',
              }}
            />
            {INFO_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-segment-item="true"
                  onClick={() => setInfoModalTab(tab.id)}
                  className="relative z-10 min-h-[36px] px-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer"
                  style={{
                    color: selected ? 'var(--accent-secondary)' : 'var(--text-muted)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 pb-6 xshort:px-4 xshort:py-3 space-y-4">
          {activeTab === 'about' && (
            <>
              <section className="space-y-2">
                <h3 className="type-body font-bold" style={{ color: 'var(--text-primary)' }}>
                  I built this because I saw a gap inside the clinic
                </h3>
                <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  During my Grade 12 STEM OJT at Orogo Surgical Medical Clinic (near Sugartowne), I watched a small, busy team operate on a strict 6:00 AM to 12:00 PM schedule. One pharmacist and one nurse shared a single phone or tablet on unreliable Wi-Fi—and every time a supplier delivery arrived mid-shift, paper stock notebooks forced them to choose between helping patients or falling behind on inventory logs.
                </p>
                <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Seeing that gap firsthand motivated me to build something practical that fits right beside real morning habits: whole-unit counting (box, bottle, pack, strip, or piece), camera barcode scanning, parked receipt photos for busy moments, and a copy-ready restock list for Messenger or Viber.
                </p>
              </section>

              <section
                className="pt-3 border-t space-y-2"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <h3 className="type-body font-bold" style={{ color: 'var(--text-primary)' }}>
                  What I engineered
                </h3>
                <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Offline-first persistence using localStorage and IndexedDB, multi-receipt queue logging with split-screen review, duplicate detection with FEFO expiry batch tracking, camera permission prompts with back-to-front fallback, and an interactive guided demo tour with local JSON backup/restore.
                </p>
              </section>

              <section
                className="pt-3 border-t space-y-2"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <p className="type-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Builder credit
                </p>
                <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Built from a real clinic workflow observation by a freshman Computer Science student at Quezon City University (QCU).
                </p>
                <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                  Stack: React 19 · TypeScript · Vite · Tailwind CSS v4 · ZXing · IndexedDB
                </p>
              </section>

              <section
                className="rounded-xl border p-3.5 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <p className="type-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  ☕️ Interested in working together? Contact me:{' '}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="underline underline-offset-2 font-bold"
                    style={{ color: 'var(--accent-secondary)' }}
                  >
                    {CONTACT_EMAIL}
                  </a>
                </p>
              </section>
            </>
          )}

          {activeTab === 'faq' && (
            <div className="space-y-4">
              {FAQ_ITEMS.map((item, idx) => (
                <details
                  key={item.q}
                  className={idx > 0 ? 'pt-3.5 border-t space-y-1.5' : 'space-y-1.5'}
                  style={idx > 0 ? { borderColor: 'var(--border-hairline)' } : undefined}
                >
                  <summary className="type-sm font-bold cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                    {item.q}
                  </summary>
                  <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="type-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  1. Preview and educational purpose
                </h3>
                <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  This application is a public showcase and educational demonstration. It illustrates an offline-first clinic inventory workflow and is not a certified medical device, pharmacy compliance system, or financial accounting tool.
                </p>
              </section>

              <section className="pt-3 border-t space-y-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
                <h3 className="type-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  2. Sample data only
                </h3>
                <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  All inventory quantities, shelf labels, expiration dates, supplier names, and delivery slip images pre-loaded in this preview are illustrative sample data. Do not enter real patient records, prescriptions, personal health information, or billing records.
                </p>
              </section>

              <section className="pt-3 border-t space-y-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
                <h3 className="type-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  3. Local browser storage & camera privacy
                </h3>
                <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  All changes, custom items, and captured receipt photos are saved solely on your own device in browser storage (localStorage and IndexedDB) and are never uploaded to an external server. Camera access is used only while scanning barcodes or photographing delivery slips inside the browser.
                </p>
              </section>

              <section className="pt-3 border-t space-y-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
                <h3 className="type-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  4. Provided as-is
                </h3>
                <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Because data is stored locally, clearing browser storage removes your changes. Use the Backup export inside Settings if you wish to keep a local JSON copy. This demo is provided as-is without warranties of any kind.
                </p>
              </section>
            </div>
          )}

          {activeTab === 'contact' && (
            <div className="space-y-4">
              <section className="space-y-2">
                <h3 className="type-body font-bold" style={{ color: 'var(--text-primary)' }}>
                  Let&apos;s build something practical
                </h3>
                <p className="type-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  I spotted a real day-to-day gap at Orogo Surgical Medical Clinic and turned it into an offline-first web app designed for real morning shifts. If you need a similar tool for your clinic, shop, or team—or want to chat about a project—reach out directly.
                </p>
              </section>

              <section
                className="rounded-2xl border p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <p className="type-body font-bold" style={{ color: 'var(--text-primary)' }}>
                  ☕️ Interested in working together? Contact me:
                </p>
                <p
                  className="type-heading font-extrabold break-all"
                  style={{ color: 'var(--accent-secondary)' }}
                >
                  {CONTACT_EMAIL}
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyEmail();
                    }}
                    className="flex-1 min-w-[140px] min-h-[44px] px-4 rounded-xl type-sm font-bold inline-flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy email</span>
                      </>
                    )}
                  </button>

                  <a
                    href={`mailto:${CONTACT_EMAIL}?subject=Working%20together%20on%20a%20clinic%20or%20inventory%20app`}
                    className="flex-1 min-w-[140px] min-h-[44px] px-4 rounded-xl border type-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--accent-secondary)',
                    }}
                  >
                    <Mail className="w-4 h-4" />
                    <span>Send email</span>
                  </a>
                </div>
              </section>

              <p className="text-[12px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Built by a freshman Computer Science student at Quezon City University (QCU).
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 xshort:px-4 xshort:py-2.5 border-t shrink-0 pb-safe sm:pb-3.5 xshort:pb-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <button
            type="button"
            onClick={() => setInfoModalTab(null)}
            className="w-full min-h-[46px] xshort:min-h-[40px] rounded-xl type-body xshort:text-[14px] font-semibold transition-colors duration-150 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--text-primary)',
            }}
          >
            Got it
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
