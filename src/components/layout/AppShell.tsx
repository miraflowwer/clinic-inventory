import { useEffect, useRef, useState } from 'react';
import { Github, Play, RotateCcw, Settings, X } from 'lucide-react';
import {
  useClinicActions,
  useClinicData,
  useClinicNotice,
  useClinicReceipts,
  useClinicUI,
} from '../../context/ClinicContext';
import { useIsSplitPane } from '../../hooks/useViewportMode';
import type { ActiveTab, StatusNotice } from '../../types/inventory';
import { MOTION_DURATIONS } from '../../utils/motion';
import { RestockRadar } from '../home/RestockRadar';
import {
  HomeTabIcon,
  ReceiveTabIcon,
  ShelfTabIcon,
} from '../icons/ClinicIcons';
import { OfflineIndicator } from '../pwa/OfflineIndicator';
import { ReceiveView } from '../receive/ReceiveView';
import { ShelfCheckView } from '../shelf/ShelfCheckView';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { SlidingSegmentIndicator } from '../ui/SlidingSegmentIndicator';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

const TABS: { id: ActiveTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'receive', label: 'Receive' },
  { id: 'shelf', label: 'Shelf check' },
];

const SPLIT_TABS: { id: 'receive' | 'shelf'; label: string }[] = [
  { id: 'receive', label: 'Receive' },
  { id: 'shelf', label: 'Shelf check' },
];

export function AppShell({
  children,
}: {
  children?: React.ReactNode;
}) {
  const { restockBuckets } = useClinicData();
  const { pendingReceipts } = useClinicReceipts();
  const { activeTab, isDemoActive, demoStep, showDemoOffer } = useClinicUI();
  const { notice, undoAvailable } = useClinicNotice();
  const {
    setActiveTab,
    setSettingsOpen,
    setInfoModalTab,
    dismissNotice,
    undoLastAction,
    dismissDemoOffer,
    startDemo,
  } = useClinicActions();
  const isSplitPane = useIsSplitPane();

  const singlePaneTabsRef = useRef<HTMLDivElement | null>(null);
  const splitPaneTabsRef = useRef<HTMLDivElement | null>(null);
  const mobileTabsRef = useRef<HTMLDivElement | null>(null);

  // Cache last notice so toast content stays visible while animating out
  const [cachedNotice, setCachedNotice] = useState<StatusNotice | null>(notice);
  useEffect(() => {
    if (notice) {
      setCachedNotice(notice);
    }
  }, [notice]);

  const noticePresence = useAnimatedPresence(Boolean(notice), MOTION_DURATIONS.noticeExit);
  const offerPresence = useAnimatedPresence(
    showDemoOffer && !isDemoActive,
    MOTION_DURATIONS.dropdownExit
  );
  const demoStripPresence = useAnimatedPresence(isDemoActive, MOTION_DURATIONS.tourExit);

  const { outOfStock, runningLow } = restockBuckets;
  const attentionCount = outOfStock.length + runningLow.length + pendingReceipts.length;
  const highlightSettings = isDemoActive && demoStep === 6;
  const highlightWatchDemo = isDemoActive && demoStep === 7;

  // On wide tablet/desktop screens (>= 900px), left column is always Restock radar.
  // Right column displays Receive or Shelf check (defaults to Receive when Home is selected).
  const wideRightTab: 'receive' | 'shelf' = activeTab === 'shelf' ? 'shelf' : 'receive';
  const activeTabIndex = TABS.findIndex((t) => t.id === activeTab);
  const splitTabIndex = wideRightTab === 'shelf' ? 1 : 0;
  const activeNotice = notice ?? cachedNotice;

  return (
    <div className="fixed inset-0 w-full h-full max-h-full overflow-hidden flex flex-col">
      {/* Top preview disclaimer bar (wide/landscape) OR compact utility bar (portrait phones) */}
      <header
        className="order-1 px-3 sm:px-6 py-1 nav-two-row:py-1.5 xshort:py-0.5 border-b shrink-0"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <p
              className="hidden nav-single:block text-[12px] sm:text-[13px] xshort:text-[12px] leading-snug truncate"
              style={{ color: 'var(--text-muted)' }}
            >
              Public preview: sample counts and shelves only.
            </p>
            <span
              className="hidden nav-single:inline text-[12px] select-none"
              style={{ color: 'var(--border-hairline)' }}
              aria-hidden="true"
            >
              ·
            </span>
            <nav aria-label="Demo information" className="flex items-center gap-1 min-[420px]:gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setInfoModalTab('about')}
                className="min-h-[32px] nav-two-row:min-h-[36px] px-0.5 text-[12px] sm:text-[13px] xshort:text-[12px] font-semibold whitespace-nowrap shrink-0 underline underline-offset-2 transition-colors duration-150 hover:opacity-75 cursor-pointer"
                style={{ color: 'var(--accent-secondary)' }}
              >
                About
              </button>
              <button
                type="button"
                onClick={() => setInfoModalTab('faq')}
                className="min-h-[32px] nav-two-row:min-h-[36px] px-0.5 text-[12px] sm:text-[13px] xshort:text-[12px] font-semibold whitespace-nowrap shrink-0 underline underline-offset-2 transition-colors duration-150 hover:opacity-75 cursor-pointer"
                style={{ color: 'var(--accent-secondary)' }}
              >
                FAQ
              </button>
              <button
                type="button"
                onClick={() => setInfoModalTab('terms')}
                className="min-h-[32px] nav-two-row:min-h-[36px] px-0.5 text-[12px] sm:text-[13px] xshort:text-[12px] font-semibold whitespace-nowrap shrink-0 underline underline-offset-2 transition-colors duration-150 hover:opacity-75 cursor-pointer"
                style={{ color: 'var(--accent-secondary)' }}
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => setInfoModalTab('contact')}
                className="min-h-[32px] nav-two-row:min-h-[36px] px-0.5 text-[12px] sm:text-[13px] xshort:text-[12px] font-semibold whitespace-nowrap shrink-0 underline underline-offset-2 transition-colors duration-150 hover:opacity-75 cursor-pointer"
                style={{ color: 'var(--accent-secondary)' }}
              >
                Contact
              </button>
              <a
                href="https://github.com/miraflowwer/clinic-inventory"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Clinic inventory on GitHub"
                className="inline-flex size-9 items-center justify-center rounded-lg hover:opacity-75"
              >
                <Github size={20} aria-hidden="true" />
              </a>
            </nav>
          </div>

          {/* Portrait phone utility actions (moves Demo & Settings out of the bottom thumb bar) */}
          <div className="hidden nav-two-row:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-tour="watch-demo-btn"
              onClick={startDemo}
              aria-label="Watch demo"
              className={`min-h-[38px] px-2.5 rounded-lg border text-[13px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 clinic-transition-press clinic-icon-nudge cursor-pointer ${
                highlightWatchDemo ? 'demo-target-pulse' : ''
              }`}
              style={{
                backgroundColor: highlightWatchDemo
                  ? 'var(--status-low-tint)'
                  : 'var(--bg-surface)',
                borderColor: highlightWatchDemo
                  ? 'var(--accent-primary)'
                  : 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0 icon-play" />
              <span className="hidden min-[360px]:inline">Demo</span>
            </button>

            <button
              type="button"
              data-tour="settings-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings"
              className={`min-w-[38px] min-h-[38px] px-2.5 rounded-lg border text-[13px] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 clinic-transition-press clinic-icon-spin cursor-pointer ${
                highlightSettings ? 'demo-target-pulse' : ''
              }`}
              style={{
                backgroundColor: highlightSettings
                  ? 'var(--status-low-tint)'
                  : 'var(--bg-surface)',
                borderColor: highlightSettings
                  ? 'var(--accent-primary)'
                  : 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Settings className="w-4 h-4 shrink-0 icon-gear" />
              <span className="hidden min-[450px]:inline">Settings</span>
            </button>
          </div>
        </div>
      </header>

      {/* First-visit non-blocking welcome offer bar */}
      {offerPresence.shouldRender && (
        <div
          className={`order-3 px-3.5 sm:px-6 py-2 xshort:py-1 border-b shrink-0 ${
            offerPresence.isClosing ? 'animate-slide-up-exit' : 'animate-slide-down'
          }`}
          style={{
            backgroundColor: 'var(--status-low-tint)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-3">
            <p className="type-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              First time here? Try the demo.
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={startDemo}
                className="min-h-[36px] px-3 rounded-lg type-sm font-semibold clinic-cta cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--text-primary)',
                }}
              >
                Watch demo
              </button>
              <button
                type="button"
                onClick={dismissDemoOffer}
                aria-label="Dismiss demo offer"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[#E2D6BC]/60 clinic-transition-press clinic-icon-close cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="w-4 h-4 icon-x" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active demo mode safety strip */}
      {demoStripPresence.shouldRender && (
        <div
          data-tour-strip="true"
          className={`order-3 px-4 py-1.5 xshort:py-1 text-center border-b shrink-0 relative z-50 ${
            demoStripPresence.isClosing ? 'opacity-0 transition-opacity duration-[240ms] ease-out' : 'animate-tour-strip-in'
          }`}
          style={{
            backgroundColor: 'var(--accent-secondary)',
            borderColor: 'var(--accent-secondary)',
            color: '#FFFDF8',
          }}
        >
          <p className="type-sm xshort:text-[13px] font-semibold">
            Demo mode. Real stock is safe.
          </p>
        </div>
      )}

      {/* Main workspace area — mounts ONLY the active single-pane OR split-pane tree */}
      <main className="order-4 flex-1 w-full max-w-[1400px] mx-auto px-2.5 sm:px-5 lg:px-7 pt-1.5 sm:pt-2 xshort:pt-1 pb-1.5 sm:pb-2.5 xshort:pb-1 flex flex-col min-h-0 overflow-hidden">
        {!isSplitPane ? (
          <div className="flex-1 w-full max-w-[720px] wide-short:max-w-[860px] mx-auto flex flex-col min-h-0 overflow-hidden">
            {activeTab === 'home' && <RestockRadar />}
            {activeTab === 'receive' && <ReceiveView />}
            {activeTab === 'shelf' && <ShelfCheckView />}
          </div>
        ) : (
          <div className="grid grid-cols-[clamp(300px,34vw,420px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 lg:gap-6 flex-1 min-h-0 overflow-hidden">
            <aside className="min-h-0 flex flex-col overflow-hidden" aria-label="Low stock list">
              <RestockRadar compact={false} />
            </aside>
            <div className="min-h-0 flex flex-col overflow-hidden">
              {wideRightTab === 'receive' ? <ReceiveView /> : <ShelfCheckView />}
            </div>
          </div>
        )}
      </main>

      {/* Status feedback bar (with smooth enter/exit & optional 5-second Undo) */}
      {noticePresence.shouldRender && activeNotice && (
        <div
          key={activeNotice.message + (activeNotice.canUndo ? '-undo' : '')}
          className="fixed left-3 right-3 bottom-[74px] nav-single:bottom-4 z-[80] flex justify-center pointer-events-none"
          role="status"
          aria-live="polite"
        >
          <div
            className={`pointer-events-auto relative overflow-hidden max-w-[440px] w-full px-4 py-3 rounded-xl shadow-lg flex items-center justify-between gap-3 border ${
              noticePresence.isClosing ? 'animate-notice-exit' : 'animate-notice-enter'
            }`}
            style={{
              backgroundColor:
                activeNotice.tone === 'empty'
                  ? 'var(--status-empty)'
                  : activeNotice.tone === 'ok'
                    ? 'var(--status-ok)'
                    : 'var(--text-primary)',
              borderColor: 'rgba(255, 253, 248, 0.2)',
              color: '#FFFDF8',
            }}
          >
            <p className="type-sm font-semibold">{activeNotice.message}</p>
            <div className="flex items-center gap-2 shrink-0">
              {activeNotice.canUndo && undoAvailable && (
                <button
                  type="button"
                  onClick={undoLastAction}
                  className="min-h-[36px] px-3 rounded-lg type-sm font-bold inline-flex items-center gap-1.5 clinic-transition-press cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>
              )}
              <button
                type="button"
                onClick={dismissNotice}
                aria-label="Dismiss notification"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-white/15 clinic-transition-press clinic-icon-close cursor-pointer"
              >
                <X className="w-4 h-4 icon-x" />
              </button>
            </div>
            {activeNotice.canUndo && undoAvailable && !noticePresence.isClosing && (
              <span
                className="absolute bottom-0 left-0 right-0 h-[3px] animate-undo-countdown"
                style={{ backgroundColor: 'rgba(242, 180, 65, 0.85)' }}
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      )}

      {/* Persistent navigation bar: top bar on tablets/desktop/landscape phones, single-row bottom thumb bar on portrait phones */}
      <nav
        aria-label="Main navigation"
        className="order-5 nav-single:order-2 relative shrink-0 z-30 border-t nav-single:border-t-0 nav-single:border-b pb-safe nav-single:pb-0"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          boxShadow: '0 1px 8px rgba(27, 42, 74, 0.05)',
        }}
      >
        <div className="max-w-[1400px] mx-auto px-2.5 sm:px-5 lg:px-7">
          {/* Portrait Phone: clean 1-row thumb tab bar */}
          <div className="hidden nav-two-row:block">
            <div ref={mobileTabsRef} className="relative grid grid-cols-3 gap-1 pt-1 pb-0.5">
              <SlidingSegmentIndicator
                activeIndex={activeTabIndex}
                containerRef={mobileTabsRef}
                pillClassName="rounded-xl"
                pillStyle={{ backgroundColor: 'var(--bg-surface-subtle)' }}
              />
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-segment-item="true"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveTab(tab.id)}
                    className="relative z-10 min-h-[48px] px-1.5 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 clinic-transition-press cursor-pointer"
                    style={{
                      color: active ? 'var(--accent-secondary)' : 'var(--text-muted)',
                    }}
                  >
                    <div
                      key={`${tab.id}-${active}`}
                      className={`relative flex items-center justify-center ${
                        active ? 'animate-tab-bounce' : ''
                      }`}
                    >
                      {tab.id === 'home' && <HomeTabIcon className="w-5 h-5" active={active} />}
                      {tab.id === 'receive' && <ReceiveTabIcon className="w-5 h-5" active={active} />}
                      {tab.id === 'shelf' && <ShelfTabIcon className="w-5 h-5" active={active} />}
                      {tab.id === 'home' && attentionCount > 0 && (
                        <AnimatedNumber
                          value={attentionCount}
                          className="ml-1 type-sm font-extrabold"
                          style={{ color: 'var(--status-empty)' }}
                        />
                      )}
                    </div>
                    <span className="text-[13px] font-semibold whitespace-nowrap leading-none">
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tablet, Desktop & Landscape Phone: single ergonomic top bar */}
          <div className="hidden nav-single:flex items-center justify-between gap-1.5 sm:gap-2 md:gap-4 py-1.5 short:py-1 xshort:py-1">
            <button
              type="button"
              data-tour="watch-demo-btn"
              onClick={startDemo}
              aria-label="Watch demo"
              className={`min-h-[40px] xshort:min-h-[38px] px-2.5 sm:px-3 md:px-4 rounded-xl border type-sm font-semibold flex items-center gap-1.5 md:gap-2 whitespace-nowrap shrink-0 clinic-transition-press clinic-icon-nudge cursor-pointer ${
                highlightWatchDemo ? 'demo-target-pulse' : ''
              }`}
              style={{
                backgroundColor: highlightWatchDemo
                  ? 'var(--status-low-tint)'
                  : 'var(--bg-surface-subtle)',
                borderColor: highlightWatchDemo
                  ? 'var(--accent-primary)'
                  : 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Play className="w-4 h-4 fill-current shrink-0 icon-play" />
              <span className="hidden sm:inline">Watch demo</span>
            </button>

            {/* Single-pane view switcher (< 900px: landscape phones & tablet portrait) */}
            <div
              ref={singlePaneTabsRef}
              className="relative flex min-[900px]:hidden items-center gap-1 p-1 xshort:p-0.5 rounded-xl"
              style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
            >
              <SlidingSegmentIndicator
                activeIndex={activeTabIndex}
                containerRef={singlePaneTabsRef}
                pillClassName="rounded-lg"
                pillStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  boxShadow: '0 1px 4px rgba(27,42,74,0.1)',
                }}
              />
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-segment-item="true"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveTab(tab.id)}
                    className="relative z-10 min-h-[38px] xshort:min-h-[36px] px-2.5 md:px-4 rounded-lg type-sm font-semibold flex items-center gap-1.5 md:gap-2 whitespace-nowrap shrink-0 clinic-transition-press cursor-pointer"
                    style={{
                      color: active ? 'var(--accent-secondary)' : 'var(--text-muted)',
                    }}
                  >
                    <span
                      key={`${tab.id}-${active}`}
                      className={`inline-flex items-center ${active ? 'animate-tab-bounce' : ''}`}
                    >
                      {tab.id === 'home' && <HomeTabIcon className="w-5 h-5 xshort:w-4 xshort:h-4 shrink-0" active={active} />}
                      {tab.id === 'receive' && <ReceiveTabIcon className="w-5 h-5 xshort:w-4 xshort:h-4 shrink-0" active={active} />}
                      {tab.id === 'shelf' && <ShelfTabIcon className="w-5 h-5 xshort:w-4 xshort:h-4 shrink-0" active={active} />}
                    </span>
                    <span>{tab.label}</span>
                    {tab.id === 'home' && attentionCount > 0 && (
                      <AnimatedNumber
                        value={attentionCount}
                        className="type-sm font-extrabold"
                        style={{ color: 'var(--status-empty)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Split-pane workspace switcher (>= 900px: Low stock list is always pinned on the left) */}
            <div
              ref={splitPaneTabsRef}
              className="hidden min-[900px]:flex relative items-center gap-1 p-1 rounded-xl"
              style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
            >
              <SlidingSegmentIndicator
                activeIndex={splitTabIndex}
                containerRef={splitPaneTabsRef}
                pillClassName="rounded-lg"
                pillStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  boxShadow: '0 1px 4px rgba(27,42,74,0.1)',
                }}
              />
              {SPLIT_TABS.map((tab) => {
                const active = wideRightTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-segment-item="true"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveTab(tab.id)}
                    className="relative z-10 min-h-[38px] px-4 rounded-lg type-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 clinic-transition-press cursor-pointer"
                    style={{
                      color: active ? 'var(--accent-secondary)' : 'var(--text-muted)',
                    }}
                  >
                    <span
                      key={`${tab.id}-${active}`}
                      className={`inline-flex items-center ${active ? 'animate-tab-bounce' : ''}`}
                    >
                      {tab.id === 'receive' && <ReceiveTabIcon className="w-5 h-5 shrink-0" active={active} />}
                      {tab.id === 'shelf' && <ShelfTabIcon className="w-5 h-5 shrink-0" active={active} />}
                    </span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-tour="settings-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings"
              className={`min-h-[40px] xshort:min-h-[38px] px-2.5 sm:px-3 md:px-4 rounded-xl border type-sm font-semibold flex items-center gap-1.5 md:gap-2 whitespace-nowrap shrink-0 clinic-transition-press clinic-icon-spin cursor-pointer ${
                highlightSettings ? 'demo-target-pulse' : ''
              }`}
              style={{
                backgroundColor: highlightSettings
                  ? 'var(--status-low-tint)'
                  : 'var(--bg-surface)',
                borderColor: highlightSettings
                  ? 'var(--accent-primary)'
                  : 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Settings className="w-4 h-4 shrink-0 icon-gear" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>
      </nav>

      <OfflineIndicator />

      {children}
    </div>
  );
}
