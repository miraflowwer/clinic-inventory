import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useClinic } from '../../context/ClinicContext';
import { useBackdropPause } from '../../hooks/useAdaptiveMotion';
import type { BackupPayload } from '../../types/inventory';
import {
  buildBackupCsv,
  buildBackupPayload,
  parseBackupJson,
  triggerFileDownload,
} from '../../utils/backupIO';
import { MOTION_DURATIONS } from '../../utils/motion';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { HoldStepperButton } from '../ui/HoldStepperButton';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

export function SettingsSheet() {
  const {
    isSettingsOpen,
    setSettingsOpen,
    settings,
    sections,
    items,
    updateSettings,
    lockSessionNow,
    addSection,
    renameSection,
    deleteSection,
    restoreFromBackup,
    resetToSeedData,
    showNotice,
  } = useClinic();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [newSectionName, setNewSectionName] = useState('');
  const [pinDraft, setPinDraft] = useState(settings.pinCode);
  const [pinMessage, setPinMessage] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [removingSectionIds, setRemovingSectionIds] = useState<Set<string>>(new Set());
  const [downloadedJson, setDownloadedJson] = useState(false);
  const [downloadedCsv, setDownloadedCsv] = useState(false);
  const timersRef = useRef<number[]>([]);

  const presence = useAnimatedPresence(isSettingsOpen, MOTION_DURATIONS.sheetExit);
  useBackdropPause(isSettingsOpen);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  if (!presence.shouldRender) return null;

  const handleClose = () => {
    setRestoreError('');
    setPendingRestore(null);
    setConfirmReset(false);
    setPinMessage('');
    setSettingsOpen(false);
  };

  const handleTogglePin = () => {
    const nextEnabled = !settings.pinEnabled;
    updateSettings({ pinEnabled: nextEnabled });
    setPinMessage(
      nextEnabled
        ? `PIN on (${settings.pinCode})`
        : 'PIN off. Opens directly.'
    );
  };

  const handleSavePin = () => {
    const cleaned = pinDraft.replace(/\D/g, '').slice(0, 4);
    if (cleaned.length !== 4) {
      setPinMessage('Enter 4 numbers.');
      return;
    }
    updateSettings({ pinCode: cleaned });
    setPinDraft(cleaned);
    setPinMessage('PIN saved.');
  };

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionName.trim()) return;
    addSection(newSectionName.trim());
    setNewSectionName('');
  };

  const handleDeleteSectionAnimated = (sectionId: string) => {
    if (sections.length <= 1 || removingSectionIds.has(sectionId)) return;
    setRemovingSectionIds((prev) => {
      const next = new Set(prev);
      next.add(sectionId);
      return next;
    });
    const timer = window.setTimeout(() => {
      deleteSection(sectionId);
      setRemovingSectionIds((prev) => {
        const next = new Set(prev);
        next.delete(sectionId);
        return next;
      });
    }, MOTION_DURATIONS.rowExit);
    timersRef.current.push(timer);
  };

  const handleDownloadJson = () => {
    const payload = buildBackupPayload(items, sections, settings);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      JSON.stringify(payload, null, 2),
      `orogo-clinic-backup-${stamp}.json`,
      'application/json'
    );
    setDownloadedJson(true);
    const t = window.setTimeout(() => setDownloadedJson(false), 2200);
    timersRef.current.push(t);
    showNotice('Backup file downloaded.', 'ok');
  };

  const handleDownloadCsv = () => {
    const csv = buildBackupCsv(items, sections);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(csv, `orogo-clinic-stock-${stamp}.csv`, 'text/csv;charset=utf-8');
    setDownloadedCsv(true);
    const t = window.setTimeout(() => setDownloadedCsv(false), 2200);
    timersRef.current.push(t);
    showNotice('Spreadsheet file exported.', 'ok');
  };

  const handlePickRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoreError('');
    setPendingRestore(null);

    try {
      const text = await file.text();
      const result = parseBackupJson(text);
      if (result.ok) {
        setPendingRestore(result.payload);
      } else {
        setRestoreError(result.error);
      }
    } catch {
      setRestoreError('Could not read that backup file.');
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-stretch wide-short:items-stretch justify-center sm:justify-end wide-short:justify-end p-0 overflow-hidden ${
        presence.isClosing ? 'animate-backdrop-dim-out' : 'animate-backdrop-dim-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Clinic settings"
      onClick={handleClose}
    >
      <div
        className={`w-full sm:max-w-[440px] wide-short:max-w-[420px] max-h-[90%] sm:h-full sm:max-h-full wide-short:h-full wide-short:max-h-full flex flex-col rounded-t-3xl sm:rounded-none sm:rounded-l-2xl wide-short:rounded-none wide-short:rounded-l-2xl border-t sm:border-t-0 sm:border-l wide-short:border-t-0 wide-short:border-l shadow-2xl overflow-hidden ${
          presence.isClosing ? 'animate-settings-exit' : 'animate-settings-enter'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 xshort:px-4 xshort:py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <h2 className="type-heading font-extrabold" style={{ color: 'var(--text-primary)' }}>
              Settings
            </h2>
            <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
              Public preview (saved on this device)
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close settings"
            className="min-w-[40px] min-h-[40px] xshort:min-w-[36px] xshort:min-h-[36px] -mr-2 flex items-center justify-center rounded-lg hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <X className="w-5 h-5 icon-x" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain clinic-scroll-fade px-5 xshort:px-4 pt-4 xshort:pt-3 pb-6 xshort:pb-4 divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
          {/* Section 1: Clinic PIN */}
          <section className="pb-5 xshort:pb-3.5 space-y-3 xshort:space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="type-body font-bold" style={{ color: 'var(--text-primary)' }}>
                  Clinic PIN
                </h3>
                <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                  4-digit shift lock
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.pinEnabled}
                aria-label="Require 4-digit PIN when opening"
                onClick={handleTogglePin}
                className="w-12 h-7 rounded-full p-0.5 flex items-center shrink-0 clinic-toggle-track cursor-pointer"
                style={{
                  backgroundColor: settings.pinEnabled
                    ? 'var(--accent-secondary)'
                    : 'var(--border-hairline)',
                }}
              >
                <span
                  className="w-6 h-6 rounded-full bg-[#FFFDF8] shadow-sm block clinic-toggle-knob"
                  style={{
                    transform: settings.pinEnabled ? 'translateX(20px)' : 'translateX(0px)',
                  }}
                />
              </button>
            </div>

            {settings.pinEnabled && (
              <div className="space-y-2.5 pt-1 animate-slide-down">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    aria-label="4-digit clinic PIN"
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="flex-1 min-w-[84px] max-w-[128px] min-h-[44px] px-3 rounded-xl border type-body font-bold text-center tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSavePin}
                    className="min-h-[44px] px-4 rounded-xl border type-sm font-semibold whitespace-nowrap shrink-0 clinic-transition-press cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={lockSessionNow}
                    className="min-h-[44px] px-3.5 rounded-xl border type-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 clinic-transition-press cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--accent-secondary)',
                    }}
                  >
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Lock</span>
                  </button>
                </div>
              </div>
            )}

            {pinMessage && (
              <p className="type-sm font-medium" style={{ color: 'var(--status-ok)' }}>
                {pinMessage}
              </p>
            )}
          </section>

          {/* Section 2: Shelf sections */}
          <section className="py-5 xshort:py-3.5 space-y-3 xshort:space-y-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
            <div>
              <h3 className="type-body font-bold" style={{ color: 'var(--text-primary)' }}>
                Shelves
              </h3>
              <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                Match your clinic shelves
              </p>
            </div>

            <div className="space-y-2">
              {sections.map((section) => {
                const isExiting = removingSectionIds.has(section.id);
                return (
                  <div
                    key={section.id}
                    className={`flex items-center gap-2 ${
                      isExiting ? 'animate-row-exit' : 'animate-row-enter'
                    }`}
                  >
                    <input
                      type="text"
                      value={section.name}
                      aria-label={`Rename ${section.name} section`}
                      onChange={(e) => renameSection(section.id, e.target.value)}
                      className="flex-1 min-h-[42px] px-3 rounded-xl border type-sm font-semibold clinic-input"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteSectionAnimated(section.id)}
                      disabled={sections.length <= 1}
                      aria-label={`Delete ${section.name} section`}
                      className="w-11 h-[42px] rounded-xl border flex items-center justify-center disabled:opacity-35 clinic-trash-hover clinic-transition-press cursor-pointer disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--status-empty)',
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddSection} className="flex gap-2">
              <input
                type="text"
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                placeholder="New shelf name"
                aria-label="New shelf name"
                className="flex-1 min-h-[44px] px-3 rounded-xl border type-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="submit"
                disabled={!newSectionName.trim()}
                className="min-h-[44px] px-4 rounded-xl type-sm font-semibold disabled:opacity-45 clinic-transition-press cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-secondary)',
                  color: '#FFFDF8',
                }}
              >
                Add
              </button>
            </form>
          </section>

          {/* Section 3: Low-stock alerts */}
          <section className="py-5 xshort:py-3.5 space-y-3.5 xshort:space-y-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
            <div>
              <h3 className="type-body font-bold" style={{ color: 'var(--text-primary)' }}>
                Alerts
              </h3>
              <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                Defaults for new items
              </p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="type-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                Low-stock count
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <HoldStepperButton
                  aria-label="Decrease default warning count"
                  disabled={settings.defaultMinThreshold <= 0}
                  onStep={() =>
                    updateSettings({
                      defaultMinThreshold: Math.max(0, settings.defaultMinThreshold - 1),
                    })
                  }
                  className="w-10 h-10 rounded-xl border flex items-center justify-center disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Minus className="w-4 h-4" />
                </HoldStepperButton>
                <AnimatedNumber
                  value={settings.defaultMinThreshold}
                  className="min-w-[2.25rem] text-center font-display text-[18px] font-extrabold"
                  style={{ color: 'var(--text-primary)' }}
                />
                <HoldStepperButton
                  aria-label="Increase default warning count"
                  onStep={() =>
                    updateSettings({
                      defaultMinThreshold: settings.defaultMinThreshold + 1,
                    })
                  }
                  className="w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Plus className="w-4 h-4" />
                </HoldStepperButton>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="type-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                Scan beep
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.soundEnabled}
                aria-label="Scan beep sound"
                onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                className="w-12 h-7 rounded-full p-0.5 flex items-center shrink-0 clinic-toggle-track cursor-pointer"
                style={{
                  backgroundColor: settings.soundEnabled
                    ? 'var(--accent-secondary)'
                    : 'var(--border-hairline)',
                }}
              >
                <span
                  className="w-6 h-6 rounded-full bg-[#FFFDF8] shadow-sm block clinic-toggle-knob"
                  style={{
                    transform: settings.soundEnabled ? 'translateX(20px)' : 'translateX(0px)',
                  }}
                />
              </button>
            </div>
          </section>

          {/* Section 4: Backup and restore */}
          <section className="pt-5 xshort:pt-3.5 pb-2 space-y-3 xshort:space-y-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
            <div>
              <h3 className="type-body font-bold" style={{ color: 'var(--text-primary)' }}>
                Backup
              </h3>
              <p className="type-sm" style={{ color: 'var(--text-muted)' }}>
                Saved on this device. Works offline.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="min-h-[44px] px-3.5 rounded-xl border type-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap clinic-transition-press clinic-icon-lift cursor-pointer"
                style={{
                  backgroundColor: downloadedJson ? 'var(--status-ok-tint)' : 'var(--bg-surface)',
                  borderColor: downloadedJson ? 'var(--status-ok)' : 'var(--border-hairline)',
                  color: downloadedJson ? 'var(--status-ok)' : 'var(--text-primary)',
                }}
              >
                {downloadedJson ? (
                  <Check className="w-4 h-4 shrink-0 animate-check-pop" />
                ) : (
                  <Download className="w-4 h-4 shrink-0" />
                )}
                <span>{downloadedJson ? 'Saved!' : 'Download backup'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="min-h-[44px] px-3.5 rounded-xl border type-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap clinic-transition-press clinic-icon-lift cursor-pointer"
                style={{
                  backgroundColor: downloadedCsv ? 'var(--status-ok-tint)' : 'var(--bg-surface)',
                  borderColor: downloadedCsv ? 'var(--status-ok)' : 'var(--border-hairline)',
                  color: downloadedCsv ? 'var(--status-ok)' : 'var(--text-primary)',
                }}
              >
                {downloadedCsv ? (
                  <Check className="w-4 h-4 shrink-0 animate-check-pop" />
                ) : (
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                )}
                <span>{downloadedCsv ? 'Exported!' : 'Export sheet (CSV)'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[44px] px-3.5 rounded-xl border type-sm font-semibold flex items-center justify-center gap-2 clinic-transition-press cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Restore backup file</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Choose JSON backup file"
              onChange={(e) => {
                void handlePickRestoreFile(e);
              }}
            />

            {restoreError && (
              <p className="type-sm font-medium" style={{ color: 'var(--status-empty)' }}>
                {restoreError}
              </p>
            )}

            {pendingRestore && (
              <div
                className="p-3.5 rounded-xl border space-y-2.5 animate-card-pop"
                style={{
                  backgroundColor: 'var(--status-low-tint)',
                  borderColor: 'rgba(154, 91, 0, 0.28)',
                }}
              >
                <p className="type-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Replace current stock with {pendingRestore.items.length} items and{' '}
                  {pendingRestore.sections.length} sections from this backup?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      restoreFromBackup(pendingRestore);
                      setPendingRestore(null);
                    }}
                    className="min-h-[40px] px-3.5 rounded-lg type-sm font-semibold clinic-transition-press cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Confirm restore
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingRestore(null)}
                    className="min-h-[40px] px-3 type-sm font-semibold clinic-transition-press cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="pt-2 border-t space-y-3" style={{ borderColor: 'var(--border-hairline)' }}>
              <PWAInstallButton />

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[40px] type-sm font-semibold flex items-center gap-1.5 clinic-transition-press cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset demo data</span>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2 p-3 rounded-xl animate-card-pop" style={{ backgroundColor: 'var(--status-empty-tint)' }}>
                  <p className="type-sm font-semibold" style={{ color: 'var(--status-empty)' }}>
                    Reset sample items?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        resetToSeedData();
                        setConfirmReset(false);
                      }}
                      className="min-h-[38px] px-3 rounded-lg type-sm font-semibold clinic-transition-press cursor-pointer"
                      style={{ backgroundColor: 'var(--status-empty)', color: '#FFFDF8' }}
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="min-h-[38px] px-2.5 type-sm font-semibold clinic-transition-press cursor-pointer"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
