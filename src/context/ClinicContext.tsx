import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_MIN_THRESHOLD,
  NOTICE_TIMEOUT_MS,
  UNDO_TIMEOUT_MS,
} from '../constants/config';
import {
  DEFAULT_SECTIONS,
  DEFAULT_SETTINGS,
  createSeedItems,
  createSeedReceipts,
} from '../constants/seedData';
import {
  loadItems,
  loadReceipts,
  loadSections,
  loadSessionUnlocked,
  loadSettings,
  saveItems,
  saveReceipts,
  saveSections,
  saveSessionUnlocked,
  saveSettings,
} from '../storage/localDb';
import type {
  ActiveTab,
  BackupPayload,
  ClinicSettings,
  IncomingBatchEntry,
  InfoModalTab,
  InventoryItem,
  ParkedReceipt,
  ShelfSection,
  StatusNotice,
  TrackingUnit,
  UndoSnapshot,
} from '../types/inventory';
import {
  addExpiryBatchToItemRecord,
  applyIncomingBatch,
  buildLoggedReceiptItems,
  computeBatchTotalUnits,
  getTabSlideDirection,
  linkBarcodeToItem,
  updateItemQuantity,
  upsertBatchEntry,
} from '../utils/inventoryMath';

interface NewItemInput {
  name: string;
  sectionId: string;
  unit: TrackingUnit;
  quantity: number;
  minThreshold: number;
  barcodes?: string[];
  iconId?: string;
  optionalExpiry?: string;
}

interface ClinicContextValue {
  // Active (real or demo sandbox) state
  items: InventoryItem[];
  sections: ShelfSection[];
  settings: ClinicSettings;
  receipts: ParkedReceipt[];
  pendingReceipts: ParkedReceipt[];
  loggedReceipts: ParkedReceipt[];
  incomingBatch: IncomingBatchEntry[];

  // UI Navigation
  activeTab: ActiveTab;
  tabDirection: 'forward' | 'back';
  setActiveTab: (tab: ActiveTab) => void;
  activeReceiptId: string | null;
  openReceipt: (receiptId: string) => void;
  closeReceipt: () => void;
  highlightedItemId: string | null;
  jumpToShelfItem: (itemId: string) => void;
  clearHighlightedItem: () => void;
  isSettingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  infoModalTab: InfoModalTab | null;
  setInfoModalTab: (tab: InfoModalTab | null) => void;
  isPreviewInfoOpen: boolean;
  setPreviewInfoOpen: (open: boolean) => void;
  isWaitingQueueOpen: boolean;
  setWaitingQueueOpen: (open: boolean) => void;

  // Session unlock
  isLocked: boolean;
  unlockSession: (pinAttempt: string) => boolean;
  lockSessionNow: () => void;

  // Notices & undo
  notice: StatusNotice | null;
  showNotice: (message: string, tone?: StatusNotice['tone']) => void;
  dismissNotice: () => void;
  undoLastAction: () => void;
  undoAvailable: boolean;

  // Receive batch actions
  addToBatch: (itemId: string, delta?: number) => void;
  setBatchItemQuantity: (itemId: string, quantity: number) => void;
  setBatchItemExpiry: (itemId: string, expiry: string | undefined) => void;
  removeBatchItem: (itemId: string) => void;
  clearBatch: () => void;
  commitIncomingBatch: (receiptIdToLog?: string) => void;

  // Receipts
  parkReceipt: (imageDataUrl: string, label?: string) => ParkedReceipt;
  discardReceipt: (receiptId: string) => void;

  // Shelf check item mutations
  setItemQuantity: (itemId: string, nextQuantity: number) => void;
  adjustItemQuantity: (itemId: string, delta: number) => void;
  createItem: (input: NewItemInput) => InventoryItem;
  addExpiryBatchToItem: (
    itemId: string,
    quantityToAdd: number,
    optionalExpiry?: string,
    extraBarcodes?: string[]
  ) => void;
  updateItem: (itemId: string, updates: Partial<Omit<InventoryItem, 'id'>>) => void;
  deleteItem: (itemId: string) => void;
  linkBarcode: (itemId: string, barcode: string) => void;

  // Settings & sections
  updateSettings: (updates: Partial<ClinicSettings>) => void;
  addSection: (name: string) => ShelfSection | null;
  renameSection: (sectionId: string, name: string) => void;
  deleteSection: (sectionId: string) => void;
  restoreFromBackup: (payload: BackupPayload) => void;
  resetToSeedData: () => void;

  // Demo tour sandbox
  isDemoActive: boolean;
  demoStep: number;
  showDemoOffer: boolean;
  dismissDemoOffer: () => void;
  startDemo: () => void;
  setDemoStep: (step: number) => void;
  endDemo: (completed: boolean) => void;
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function ClinicProvider({ children }: { children: React.ReactNode }) {
  // Real persisted clinic state
  const [realItems, setRealItems] = useState<InventoryItem[]>(() => loadItems());
  const [realSections, setRealSections] = useState<ShelfSection[]>(() => loadSections());
  const [realSettings, setRealSettings] = useState<ClinicSettings>(() => loadSettings());
  const [realReceipts, setRealReceipts] = useState<ParkedReceipt[]>([]);
  const [realBatch, setRealBatch] = useState<IncomingBatchEntry[]>([]);

  // Demo sandbox state (never persisted)
  const [isDemoActive, setIsDemoActive] = useState(false);
  const [demoStep, setDemoStep] = useState(0);
  const [sandboxItems, setSandboxItems] = useState<InventoryItem[]>([]);
  const [sandboxSections, setSandboxSections] = useState<ShelfSection[]>([]);
  const [sandboxReceipts, setSandboxReceipts] = useState<ParkedReceipt[]>([]);
  const [sandboxBatch, setSandboxBatch] = useState<IncomingBatchEntry[]>([]);
  const tabBeforeDemoRef = useRef<ActiveTab>('home');

  // First-visit non-blocking offer banner
  const [showDemoOffer, setShowDemoOffer] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return false;
    } catch {
      // Ignore invalid URL
    }
    return !loadSettings().hasCompletedDemo;
  });

  // UI state
  const [activeTab, setActiveTabState] = useState<ActiveTab>('home');
  const [tabDirection, setTabDirection] = useState<'forward' | 'back'>('forward');
  const [activeReceiptId, setActiveReceiptId] = useState<string | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [infoModalTab, setInfoModalTab] = useState<InfoModalTab | null>(null);
  const [isWaitingQueueOpen, setWaitingQueueOpen] = useState(false);
  const isPreviewInfoOpen = infoModalTab !== null;
  const setPreviewInfoOpen = useCallback((open: boolean) => {
    setInfoModalTab(open ? 'about' : null);
  }, []);
  const [sessionUnlocked, setSessionUnlocked] = useState<boolean>(() => loadSessionUnlocked());

  // Notice and undo
  const [notice, setNotice] = useState<StatusNotice | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // Hydrate receipts from IndexedDB asynchronously on mount
  useEffect(() => {
    let active = true;
    void loadReceipts().then((loaded) => {
      if (active) {
        setRealReceipts(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Cleanup timers
  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  // Persist real state changes
  useEffect(() => {
    saveItems(realItems);
  }, [realItems]);

  useEffect(() => {
    saveSections(realSections);
  }, [realSections]);

  useEffect(() => {
    saveSettings(realSettings);
  }, [realSettings]);

  const persistReceipts = useCallback((next: ParkedReceipt[]) => {
    setRealReceipts(next);
    void saveReceipts(next);
  }, []);

  // Active pointers based on sandbox mode
  const items = isDemoActive ? sandboxItems : realItems;
  const sections = isDemoActive ? sandboxSections : realSections;
  const receipts = isDemoActive ? sandboxReceipts : realReceipts;
  const incomingBatch = isDemoActive ? sandboxBatch : realBatch;
  const settings = realSettings;

  const setActiveItems = useCallback(
    (updater: (prev: InventoryItem[]) => InventoryItem[]) => {
      if (isDemoActive) {
        setSandboxItems(updater);
      } else {
        setRealItems(updater);
      }
    },
    [isDemoActive]
  );

  const setActiveReceipts = useCallback(
    (updater: (prev: ParkedReceipt[]) => ParkedReceipt[]) => {
      if (isDemoActive) {
        setSandboxReceipts(updater);
      } else {
        setRealReceipts((prev) => {
          const next = updater(prev);
          void saveReceipts(next);
          return next;
        });
      }
    },
    [isDemoActive]
  );

  const setActiveBatch = useCallback(
    (updater: (prev: IncomingBatchEntry[]) => IncomingBatchEntry[]) => {
      if (isDemoActive) {
        setSandboxBatch(updater);
      } else {
        setRealBatch(updater);
      }
    },
    [isDemoActive]
  );

  const pendingReceipts = useMemo(
    () => receipts.filter((r) => r.status === 'pending'),
    [receipts]
  );

  const loggedReceipts = useMemo(
    () =>
      receipts
        .filter((r) => r.status === 'logged')
        .sort((a, b) => (b.loggedAt ?? b.createdAt).localeCompare(a.loggedAt ?? a.createdAt)),
    [receipts]
  );

  const showNotice = useCallback(
    (message: string, tone: StatusNotice['tone'] = 'info') => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      setNotice({ message, tone, canUndo: false });
      noticeTimerRef.current = window.setTimeout(() => {
        setNotice(null);
      }, NOTICE_TIMEOUT_MS);
    },
    []
  );

  const pushUndoNotice = useCallback((snapshot: UndoSnapshot) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    setUndoSnapshot(snapshot);
    setNotice({ message: snapshot.message, tone: 'ok', canUndo: true });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoSnapshot(null);
      setNotice((prev) => (prev?.canUndo ? null : prev));
    }, UNDO_TIMEOUT_MS);
  }, []);

  const dismissNotice = useCallback(() => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setNotice(null);
  }, []);

  const undoLastAction = useCallback(() => {
    if (!undoSnapshot) return;
    if (Date.now() > undoSnapshot.expiresAt) {
      setUndoSnapshot(null);
      return;
    }
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);

    setActiveItems(() => undoSnapshot.previousItems);
    if (undoSnapshot.previousReceipts) {
      const restored = undoSnapshot.previousReceipts;
      setActiveReceipts(() => restored);
    }

    setUndoSnapshot(null);
    showNotice('Undone. Previous stock counts restored.', 'info');
  }, [undoSnapshot, setActiveItems, setActiveReceipts, showNotice]);

  // Navigation helpers
  const setActiveTab = useCallback((tab: ActiveTab) => {
    setActiveTabState((prev) => {
      setTabDirection(getTabSlideDirection(prev, tab));
      return tab;
    });
    if (tab !== 'receive') {
      setActiveReceiptId(null);
    }
  }, []);

  const openReceipt = useCallback((receiptId: string) => {
    setActiveTabState((prev) => {
      if (prev !== 'receive') {
        setTabDirection(getTabSlideDirection(prev, 'receive'));
      }
      return 'receive';
    });
    setActiveReceiptId(receiptId);
  }, []);

  const closeReceipt = useCallback(() => {
    setActiveReceiptId(null);
  }, []);

  const jumpToShelfItem = useCallback((itemId: string) => {
    setActiveTabState((prev) => {
      setTabDirection(getTabSlideDirection(prev, 'shelf'));
      return 'shelf';
    });
    setActiveReceiptId(null);
    setHighlightedItemId(itemId);
  }, []);

  const clearHighlightedItem = useCallback(() => {
    setHighlightedItemId(null);
  }, []);

  // Session lock
  const isLocked = realSettings.pinEnabled && !sessionUnlocked;

  const unlockSession = useCallback(
    (pinAttempt: string) => {
      if (pinAttempt === realSettings.pinCode) {
        setSessionUnlocked(true);
        saveSessionUnlocked(true);
        return true;
      }
      return false;
    },
    [realSettings.pinCode]
  );

  const lockSessionNow = useCallback(() => {
    if (!realSettings.pinEnabled) return;
    setSessionUnlocked(false);
    saveSessionUnlocked(false);
    setSettingsOpen(false);
  }, [realSettings.pinEnabled]);

  // Incoming batch
  const addToBatch = useCallback(
    (itemId: string, delta: number = 1) => {
      setActiveBatch((prev) => upsertBatchEntry(prev, itemId, delta));
    },
    [setActiveBatch]
  );

  const setBatchItemQuantity = useCallback(
    (itemId: string, quantity: number) => {
      const safeQty = Math.max(0, Math.round(quantity));
      setActiveBatch((prev) => {
        if (safeQty <= 0) {
          return prev.filter((e) => e.itemId !== itemId);
        }
        const exists = prev.some((e) => e.itemId === itemId);
        if (!exists) return [...prev, { itemId, quantityToAdd: safeQty }];
        return prev.map((e) =>
          e.itemId === itemId ? { ...e, quantityToAdd: safeQty } : e
        );
      });
    },
    [setActiveBatch]
  );

  const setBatchItemExpiry = useCallback(
    (itemId: string, expiry: string | undefined) => {
      setActiveBatch((prev) =>
        prev.map((entry) =>
          entry.itemId === itemId ? { ...entry, optionalExpiry: expiry } : entry
        )
      );
    },
    [setActiveBatch]
  );

  const removeBatchItem = useCallback(
    (itemId: string) => {
      setActiveBatch((prev) => prev.filter((e) => e.itemId !== itemId));
    },
    [setActiveBatch]
  );

  const clearBatch = useCallback(() => {
    setActiveBatch(() => []);
  }, [setActiveBatch]);

  const commitIncomingBatch = useCallback(
    (receiptIdToLog?: string) => {
      if (incomingBatch.length === 0) return;

      const previousItems = items.map((item) => ({ ...item, barcodes: [...item.barcodes] }));
      const previousReceipts = receiptIdToLog
        ? receipts.map((r) => ({
            ...r,
            loggedItems: r.loggedItems ? r.loggedItems.map((li) => ({ ...li })) : undefined,
          }))
        : undefined;
      const totalUnits = computeBatchTotalUnits(incomingBatch);
      const loggedItemsSnapshot = buildLoggedReceiptItems(items, incomingBatch);
      const loggedAtIso = new Date().toISOString();

      setActiveItems((prev) => applyIncomingBatch(prev, incomingBatch));

      if (receiptIdToLog) {
        setActiveReceipts((prev) =>
          prev.map((r) =>
            r.id === receiptIdToLog
              ? {
                  ...r,
                  status: 'logged',
                  loggedAt: loggedAtIso,
                  loggedItems: loggedItemsSnapshot,
                }
              : r
          )
        );
        setActiveReceiptId(null);
      }

      setActiveBatch(() => []);

      const label = totalUnits === 1 ? '1 unit' : `${totalUnits} units`;
      pushUndoNotice({
        previousItems,
        previousReceipts,
        message: receiptIdToLog
          ? `Receipt saved. Added ${label}.`
          : `Added ${label} to stock.`,
        expiresAt: Date.now() + UNDO_TIMEOUT_MS,
      });
    },
    [incomingBatch, items, receipts, setActiveItems, setActiveReceipts, setActiveBatch, pushUndoNotice]
  );

  // Receipts
  const parkReceipt = useCallback(
    (imageDataUrl: string, label?: string): ParkedReceipt => {
      const now = new Date();
      const timeLabel = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      const receipt: ParkedReceipt = {
        id: makeId('receipt'),
        createdAt: now.toISOString(),
        imageDataUrl,
        label: label || `Delivery slip (${timeLabel})`,
        status: 'pending',
      };
      setActiveReceipts((prev) => [receipt, ...prev]);
      showNotice('Receipt parked for later.', 'low');
      return receipt;
    },
    [setActiveReceipts, showNotice]
  );

  const discardReceipt = useCallback(
    (receiptId: string) => {
      setActiveReceipts((prev) => prev.filter((r) => r.id !== receiptId));
      if (activeReceiptId === receiptId) {
        setActiveReceiptId(null);
      }
      showNotice('Parked receipt removed.', 'info');
    },
    [activeReceiptId, setActiveReceipts, showNotice]
  );

  // Shelf check item mutations (instant auto-save)
  const setItemQuantity = useCallback(
    (itemId: string, nextQuantity: number) => {
      setActiveItems((prev) => updateItemQuantity(prev, itemId, nextQuantity));
    },
    [setActiveItems]
  );

  const adjustItemQuantity = useCallback(
    (itemId: string, delta: number) => {
      setActiveItems((prev) => {
        const target = prev.find((i) => i.id === itemId);
        if (!target) return prev;
        return updateItemQuantity(prev, itemId, target.quantity + delta);
      });
    },
    [setActiveItems]
  );

  const createItem = useCallback(
    (input: NewItemInput): InventoryItem => {
      const nowIso = new Date().toISOString();
      const qty = Math.max(0, Math.round(input.quantity));
      const cleanExpiry = input.optionalExpiry?.trim() || undefined;
      const newItem: InventoryItem = {
        id: makeId('item'),
        name: input.name.trim(),
        sectionId: input.sectionId,
        unit: input.unit,
        quantity: qty,
        minThreshold: Math.max(0, Math.round(input.minThreshold)),
        barcodes: (input.barcodes ?? []).map((b) => b.trim()).filter(Boolean),
        iconId: input.iconId,
        optionalExpiry: cleanExpiry,
        expiryBatches:
          cleanExpiry && qty > 0
            ? [{ id: makeId('batch'), quantity: qty, optionalExpiry: cleanExpiry }]
            : undefined,
        updatedAt: nowIso,
      };
      setActiveItems((prev) => [...prev, newItem]);
      showNotice(`Added ${newItem.name}.`, 'ok');
      return newItem;
    },
    [setActiveItems, showNotice]
  );

  const addExpiryBatchToItem = useCallback(
    (
      itemId: string,
      quantityToAdd: number,
      optionalExpiry?: string,
      extraBarcodes?: string[]
    ) => {
      const target = items.find((i) => i.id === itemId);
      setActiveItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? addExpiryBatchToItemRecord(item, quantityToAdd, optionalExpiry, extraBarcodes)
            : item
        )
      );
      if (target) {
        const expText = optionalExpiry?.trim() ? ` (Exp ${optionalExpiry.trim()})` : '';
        showNotice(`Added +${quantityToAdd} to ${target.name}${expText}.`, 'ok');
      }
    },
    [items, setActiveItems, showNotice]
  );

  const updateItem = useCallback(
    (itemId: string, updates: Partial<Omit<InventoryItem, 'id'>>) => {
      const nowIso = new Date().toISOString();
      setActiveItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                ...updates,
                name: updates.name !== undefined ? updates.name.trim() : item.name,
                updatedAt: nowIso,
              }
            : item
        )
      );
      showNotice('Item saved.', 'ok');
    },
    [setActiveItems, showNotice]
  );

  const deleteItem = useCallback(
    (itemId: string) => {
      setActiveItems((prev) => prev.filter((item) => item.id !== itemId));
      setActiveBatch((prev) => prev.filter((entry) => entry.itemId !== itemId));
      showNotice('Item removed from shelf list.', 'info');
    },
    [setActiveItems, setActiveBatch, showNotice]
  );

  const linkBarcode = useCallback(
    (itemId: string, barcode: string) => {
      setActiveItems((prev) => linkBarcodeToItem(prev, itemId, barcode));
    },
    [setActiveItems]
  );

  // Settings & sections (always real state)
  const updateSettings = useCallback((updates: Partial<ClinicSettings>) => {
    setRealSettings((prev) => {
      const next = { ...prev, ...updates };
      if (updates.pinEnabled === false) {
        setSessionUnlocked(true);
        saveSessionUnlocked(true);
      }
      return next;
    });
  }, []);

  const addSection = useCallback(
    (name: string): ShelfSection | null => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const slug = trimmed
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const id = `${slug || 'section'}-${Date.now().toString(36).slice(-4)}`;
      const section: ShelfSection = {
        id,
        name: trimmed,
        order: realSections.length,
      };
      setRealSections((prev) => [...prev, section]);
      showNotice(`Added ${trimmed} shelf section.`, 'ok');
      return section;
    },
    [realSections.length, showNotice]
  );

  const renameSection = useCallback((sectionId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setRealSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, name: trimmed } : s))
    );
  }, []);

  const deleteSection = useCallback(
    (sectionId: string) => {
      if (realSections.length <= 1) {
        showNotice('Keep at least one shelf section.', 'low');
        return;
      }
      const remaining = realSections
        .filter((s) => s.id !== sectionId)
        .map((s, idx) => ({ ...s, order: idx }));
      const fallbackId = remaining[0].id;

      setRealSections(remaining);
      setRealItems((prev) =>
        prev.map((item) =>
          item.sectionId === sectionId ? { ...item, sectionId: fallbackId } : item
        )
      );
      showNotice(`Section removed. Items moved to ${remaining[0].name}.`, 'info');
    },
    [realSections, showNotice]
  );

  const restoreFromBackup = useCallback(
    (payload: BackupPayload) => {
      setRealSections(payload.sections);
      setRealItems(payload.items);
      setRealSettings(payload.settings);
      setRealBatch([]);
      showNotice(`Restored ${payload.items.length} items from backup.`, 'ok');
    },
    [showNotice]
  );

  const resetToSeedData = useCallback(() => {
    const seedItems = createSeedItems();
    const seedReceipts = createSeedReceipts();
    setRealSections(DEFAULT_SECTIONS);
    setRealItems(seedItems);
    setRealSettings({ ...DEFAULT_SETTINGS, hasCompletedDemo: true });
    setRealBatch([]);
    persistReceipts(seedReceipts);
    setActiveReceiptId(null);
    setSessionUnlocked(true);
    saveSessionUnlocked(true);
    showNotice('Sample clinic data restored.', 'ok');
  }, [persistReceipts, showNotice]);

  // Controlled demo sandbox lifecycle
  const dismissDemoOffer = useCallback(() => {
    setShowDemoOffer(false);
    setRealSettings((prev) => ({ ...prev, hasCompletedDemo: true }));
  }, []);

  const startDemo = useCallback(() => {
    tabBeforeDemoRef.current = activeTab;
    setShowDemoOffer(false);
    setSettingsOpen(false);
    setActiveReceiptId(null);
    setUndoSnapshot(null);
    setNotice(null);

    setSandboxItems(
      realItems.map((item) => ({ ...item, barcodes: [...item.barcodes] }))
    );
    setSandboxSections(realSections.map((s) => ({ ...s })));
    setSandboxReceipts(realReceipts.map((r) => ({ ...r })));
    setSandboxBatch([]);
    setIsDemoActive(true);
    setDemoStep(0);
    setTabDirection('back');
    setActiveTabState('home');
  }, [activeTab, realItems, realReceipts, realSections]);

  const endDemo = useCallback(
    (completed: boolean) => {
      setIsDemoActive(false);
      setDemoStep(0);
      setSandboxBatch([]);
      setUndoSnapshot(null);
      setNotice(null);
      setActiveReceiptId(null);
      setTabDirection('back');
      setActiveTabState(tabBeforeDemoRef.current);
      setRealSettings((prev) => ({
        ...prev,
        hasCompletedDemo: completed ? true : prev.hasCompletedDemo || true,
      }));
      if (completed) {
        showNotice('Demo done. Real stock is unchanged.', 'ok');
      }
    },
    [showNotice]
  );

  const value = useMemo<ClinicContextValue>(
    () => ({
      items,
      sections,
      settings: {
        ...settings,
        defaultMinThreshold: settings.defaultMinThreshold ?? DEFAULT_MIN_THRESHOLD,
      },
      receipts,
      pendingReceipts,
      loggedReceipts,
      incomingBatch,
      activeTab,
      tabDirection,
      setActiveTab,
      activeReceiptId,
      openReceipt,
      closeReceipt,
      highlightedItemId,
      jumpToShelfItem,
      clearHighlightedItem,
      isSettingsOpen,
      setSettingsOpen,
      infoModalTab,
      setInfoModalTab,
      isPreviewInfoOpen,
      setPreviewInfoOpen,
      isWaitingQueueOpen,
      setWaitingQueueOpen,
      isLocked,
      unlockSession,
      lockSessionNow,
      notice,
      showNotice,
      dismissNotice,
      undoLastAction,
      undoAvailable: undoSnapshot !== null,
      addToBatch,
      setBatchItemQuantity,
      setBatchItemExpiry,
      removeBatchItem,
      clearBatch,
      commitIncomingBatch,
      parkReceipt,
      discardReceipt,
      setItemQuantity,
      adjustItemQuantity,
      createItem,
      addExpiryBatchToItem,
      updateItem,
      deleteItem,
      linkBarcode,
      updateSettings,
      addSection,
      renameSection,
      deleteSection,
      restoreFromBackup,
      resetToSeedData,
      isDemoActive,
      demoStep,
      showDemoOffer,
      dismissDemoOffer,
      startDemo,
      setDemoStep,
      endDemo,
    }),
    [
      items,
      sections,
      settings,
      receipts,
      pendingReceipts,
      loggedReceipts,
      incomingBatch,
      activeTab,
      tabDirection,
      setActiveTab,
      activeReceiptId,
      openReceipt,
      closeReceipt,
      highlightedItemId,
      jumpToShelfItem,
      clearHighlightedItem,
      isSettingsOpen,
      infoModalTab,
      isPreviewInfoOpen,
      setPreviewInfoOpen,
      isWaitingQueueOpen,
      isLocked,
      unlockSession,
      lockSessionNow,
      notice,
      showNotice,
      dismissNotice,
      undoLastAction,
      undoSnapshot,
      addToBatch,
      setBatchItemQuantity,
      setBatchItemExpiry,
      removeBatchItem,
      clearBatch,
      commitIncomingBatch,
      parkReceipt,
      discardReceipt,
      setItemQuantity,
      adjustItemQuantity,
      createItem,
      addExpiryBatchToItem,
      updateItem,
      deleteItem,
      linkBarcode,
      updateSettings,
      addSection,
      renameSection,
      deleteSection,
      restoreFromBackup,
      resetToSeedData,
      isDemoActive,
      demoStep,
      showDemoOffer,
      dismissDemoOffer,
      startDemo,
      endDemo,
    ]
  );

  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>;
}

export function useClinic(): ClinicContextValue {
  const ctx = useContext(ClinicContext);
  if (!ctx) {
    throw new Error('useClinic must be used within ClinicProvider');
  }
  return ctx;
}
