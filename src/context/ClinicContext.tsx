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
  EXPIRING_SOON_MONTHS,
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
  deleteReceiptById,
  loadItems,
  loadReceipts,
  loadSections,
  loadSessionUnlocked,
  loadSettings,
  putReceipt,
  saveItems,
  saveReceipts,
  saveSections,
  saveSessionUnlocked,
  saveSettings,
  scheduleSaveItems,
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
  getExpiringSoonItems,
  getRestockBuckets,
  getTabSlideDirection,
  linkBarcodeToItem,
  updateItemQuantity,
  upsertBatchEntry,
  type ExpiringItemEntry,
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

export interface ClinicDataContextValue {
  items: InventoryItem[];
  itemsById: Map<string, InventoryItem>;
  sections: ShelfSection[];
  settings: ClinicSettings;
  incomingBatch: IncomingBatchEntry[];
  restockBuckets: {
    outOfStock: InventoryItem[];
    runningLow: InventoryItem[];
  };
  expiringSoon: ExpiringItemEntry[];
}

export interface ClinicReceiptsContextValue {
  receipts: ParkedReceipt[];
  pendingReceipts: ParkedReceipt[];
  loggedReceipts: ParkedReceipt[];
}

export interface ClinicUIContextValue {
  activeTab: ActiveTab;
  tabDirection: 'forward' | 'back';
  activeReceiptId: string | null;
  highlightedItemId: string | null;
  isSettingsOpen: boolean;
  infoModalTab: InfoModalTab | null;
  isPreviewInfoOpen: boolean;
  isWaitingQueueOpen: boolean;
  isLocked: boolean;
  isDemoActive: boolean;
  demoStep: number;
  showDemoOffer: boolean;
}

export interface ClinicNoticeContextValue {
  notice: StatusNotice | null;
  undoAvailable: boolean;
}

export interface ClinicActionsContextValue {
  setActiveTab: (tab: ActiveTab) => void;
  openReceipt: (receiptId: string) => void;
  closeReceipt: () => void;
  jumpToShelfItem: (itemId: string) => void;
  clearHighlightedItem: () => void;
  setSettingsOpen: (open: boolean) => void;
  setInfoModalTab: (tab: InfoModalTab | null) => void;
  setPreviewInfoOpen: (open: boolean) => void;
  setWaitingQueueOpen: (open: boolean) => void;
  unlockSession: (pinAttempt: string) => boolean;
  lockSessionNow: () => void;
  showNotice: (message: string, tone?: StatusNotice['tone']) => void;
  dismissNotice: () => void;
  undoLastAction: () => void;
  addToBatch: (itemId: string, delta?: number) => void;
  setBatchItemQuantity: (itemId: string, quantity: number) => void;
  setBatchItemExpiry: (itemId: string, expiry: string | undefined) => void;
  removeBatchItem: (itemId: string) => void;
  clearBatch: () => void;
  commitIncomingBatch: (receiptIdToLog?: string) => void;
  parkReceipt: (imageDataUrl: string, label?: string, thumbnailDataUrl?: string) => ParkedReceipt;
  discardReceipt: (receiptId: string) => void;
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
  updateSettings: (updates: Partial<ClinicSettings>) => void;
  addSection: (name: string) => ShelfSection | null;
  renameSection: (sectionId: string, name: string) => void;
  deleteSection: (sectionId: string) => void;
  restoreFromBackup: (payload: BackupPayload) => void;
  resetToSeedData: () => void;
  dismissDemoOffer: () => void;
  startDemo: () => void;
  setDemoStep: (step: number) => void;
  endDemo: (completed: boolean) => void;
}

type ClinicContextValue = ClinicDataContextValue &
  ClinicReceiptsContextValue &
  ClinicUIContextValue &
  ClinicNoticeContextValue &
  ClinicActionsContextValue;

const ClinicDataContext = createContext<ClinicDataContextValue | null>(null);
const ClinicReceiptsContext = createContext<ClinicReceiptsContextValue | null>(null);
const ClinicUIContext = createContext<ClinicUIContextValue | null>(null);
const ClinicNoticeContext = createContext<ClinicNoticeContextValue | null>(null);
const ClinicActionsContext = createContext<ClinicActionsContextValue | null>(null);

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
  const [sessionUnlocked, setSessionUnlocked] = useState<boolean>(() => loadSessionUnlocked());

  // Notice and undo
  const [notice, setNotice] = useState<StatusNotice | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const skipNextDebouncedSaveRef = useRef(false);
  const isFirstItemsMountRef = useRef(true);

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

  // Debounced persist for real items (prevents synchronous JSON.stringify jank during rapid taps)
  useEffect(() => {
    if (isFirstItemsMountRef.current) {
      isFirstItemsMountRef.current = false;
      return;
    }
    if (skipNextDebouncedSaveRef.current) {
      skipNextDebouncedSaveRef.current = false;
      return;
    }
    scheduleSaveItems(realItems);
  }, [realItems]);

  useEffect(() => {
    saveSections(realSections);
  }, [realSections]);

  useEffect(() => {
    saveSettings(realSettings);
  }, [realSettings]);

  // Active pointers based on sandbox mode
  const items = isDemoActive ? sandboxItems : realItems;
  const sections = isDemoActive ? sandboxSections : realSections;
  const receipts = isDemoActive ? sandboxReceipts : realReceipts;
  const incomingBatch = isDemoActive ? sandboxBatch : realBatch;

  const settings = useMemo<ClinicSettings>(
    () => ({
      ...realSettings,
      defaultMinThreshold: realSettings.defaultMinThreshold ?? DEFAULT_MIN_THRESHOLD,
    }),
    [realSettings]
  );

  // Keep refs to latest values so action callbacks remain referentially stable
  const itemsRef = useRef(items);
  const realItemsRef = useRef(realItems);
  const sectionsRef = useRef(sections);
  const realSectionsRef = useRef(realSections);
  const settingsRef = useRef(realSettings);
  const receiptsRef = useRef(receipts);
  const realReceiptsRef = useRef(realReceipts);
  const incomingBatchRef = useRef(incomingBatch);
  const isDemoActiveRef = useRef(isDemoActive);
  const activeTabRef = useRef(activeTab);
  const activeReceiptIdRef = useRef(activeReceiptId);
  const undoSnapshotRef = useRef(undoSnapshot);

  itemsRef.current = items;
  realItemsRef.current = realItems;
  sectionsRef.current = sections;
  realSectionsRef.current = realSections;
  settingsRef.current = realSettings;
  receiptsRef.current = receipts;
  realReceiptsRef.current = realReceipts;
  incomingBatchRef.current = incomingBatch;
  isDemoActiveRef.current = isDemoActive;
  activeTabRef.current = activeTab;
  activeReceiptIdRef.current = activeReceiptId;
  undoSnapshotRef.current = undoSnapshot;

  const setActiveItems = useCallback(
    (updater: (prev: InventoryItem[]) => InventoryItem[]) => {
      if (isDemoActiveRef.current) {
        setSandboxItems(updater);
      } else {
        setRealItems(updater);
      }
    },
    []
  );

  const setActiveBatch = useCallback(
    (updater: (prev: IncomingBatchEntry[]) => IncomingBatchEntry[]) => {
      if (isDemoActiveRef.current) {
        setSandboxBatch(updater);
      } else {
        setRealBatch(updater);
      }
    },
    []
  );

  // Derived memoized data indexes
  const itemsById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items]
  );

  const restockBuckets = useMemo(() => getRestockBuckets(items), [items]);

  const expiringSoon = useMemo(
    () => getExpiringSoonItems(items, new Date(), EXPIRING_SOON_MONTHS),
    [items]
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

  const isLocked = realSettings.pinEnabled && !sessionUnlocked;

  // Actions (all referentially stable)
  const setPreviewInfoOpen = useCallback((open: boolean) => {
    setInfoModalTab(open ? 'about' : null);
  }, []);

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
    const snap = undoSnapshotRef.current;
    if (!snap) return;
    if (Date.now() > snap.expiresAt) {
      setUndoSnapshot(null);
      return;
    }
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);

    setActiveItems(() => snap.previousItems);
    if (snap.previousReceipts) {
      const restored = snap.previousReceipts;
      if (isDemoActiveRef.current) {
        setSandboxReceipts(restored);
      } else {
        setRealReceipts(restored);
        void saveReceipts(restored);
      }
    }

    setUndoSnapshot(null);
    showNotice('Undone. Previous stock counts restored.', 'info');
  }, [setActiveItems, showNotice]);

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
  const unlockSession = useCallback((pinAttempt: string) => {
    if (pinAttempt === settingsRef.current.pinCode) {
      setSessionUnlocked(true);
      saveSessionUnlocked(true);
      return true;
    }
    return false;
  }, []);

  const lockSessionNow = useCallback(() => {
    if (!settingsRef.current.pinEnabled) return;
    setSessionUnlocked(false);
    saveSessionUnlocked(false);
    setSettingsOpen(false);
  }, []);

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
      const batchSnapshot = incomingBatchRef.current;
      if (batchSnapshot.length === 0) return;

      const currentItems = itemsRef.current;
      const currentReceipts = receiptsRef.current;
      const previousItems = currentItems.map((item) => ({
        ...item,
        barcodes: [...item.barcodes],
      }));
      const previousReceipts = receiptIdToLog
        ? currentReceipts.map((r) => ({
            ...r,
            loggedItems: r.loggedItems
              ? r.loggedItems.map((li) => ({ ...li }))
              : undefined,
          }))
        : undefined;
      const totalUnits = computeBatchTotalUnits(batchSnapshot);
      const loggedItemsSnapshot = buildLoggedReceiptItems(currentItems, batchSnapshot);
      const loggedAtIso = new Date().toISOString();

      setActiveItems((prev) => applyIncomingBatch(prev, batchSnapshot));

      if (receiptIdToLog) {
        if (isDemoActiveRef.current) {
          setSandboxReceipts((prev) =>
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
        } else {
          setRealReceipts((prev) => {
            let updatedRecord: ParkedReceipt | null = null;
            const next = prev.map((r) => {
              if (r.id !== receiptIdToLog) return r;
              updatedRecord = {
                ...r,
                status: 'logged',
                loggedAt: loggedAtIso,
                loggedItems: loggedItemsSnapshot,
              };
              return updatedRecord;
            });
            if (updatedRecord) {
              void putReceipt(updatedRecord, next);
            }
            return next;
          });
        }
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
    [setActiveItems, setActiveBatch, pushUndoNotice]
  );

  // Receipts (targeted single-record IDB put/delete instead of clear+rewrite-all)
  const parkReceipt = useCallback(
    (imageDataUrl: string, label?: string, thumbnailDataUrl?: string): ParkedReceipt => {
      const now = new Date();
      const timeLabel = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      const receipt: ParkedReceipt = {
        id: makeId('receipt'),
        createdAt: now.toISOString(),
        imageDataUrl,
        thumbnailDataUrl,
        label: label || `Delivery slip (${timeLabel})`,
        status: 'pending',
      };
      if (isDemoActiveRef.current) {
        setSandboxReceipts((prev) => [receipt, ...prev]);
      } else {
        setRealReceipts((prev) => {
          const next = [receipt, ...prev];
          void putReceipt(receipt, next);
          return next;
        });
      }
      showNotice('Receipt parked for later.', 'low');
      return receipt;
    },
    [showNotice]
  );

  const discardReceipt = useCallback(
    (receiptId: string) => {
      if (isDemoActiveRef.current) {
        setSandboxReceipts((prev) => prev.filter((r) => r.id !== receiptId));
      } else {
        setRealReceipts((prev) => {
          const next = prev.filter((r) => r.id !== receiptId);
          void deleteReceiptById(receiptId, next);
          return next;
        });
      }
      if (activeReceiptIdRef.current === receiptId) {
        setActiveReceiptId(null);
      }
      showNotice('Parked receipt removed.', 'info');
    },
    [showNotice]
  );

  // Shelf check item mutations (debounced auto-save for smooth rapid tapping)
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
      const target = itemsRef.current.find((i) => i.id === itemId);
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
    [setActiveItems, showNotice]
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
        order: realSectionsRef.current.length,
      };
      setRealSections((prev) => [...prev, section]);
      showNotice(`Added ${trimmed} shelf section.`, 'ok');
      return section;
    },
    [showNotice]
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
      const current = realSectionsRef.current;
      if (current.length <= 1) {
        showNotice('Keep at least one shelf section.', 'low');
        return;
      }
      const remaining = current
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
    [showNotice]
  );

  const restoreFromBackup = useCallback(
    (payload: BackupPayload) => {
      skipNextDebouncedSaveRef.current = true;
      saveItems(payload.items);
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
    skipNextDebouncedSaveRef.current = true;
    saveItems(seedItems);
    setRealSections(DEFAULT_SECTIONS);
    setRealItems(seedItems);
    setRealSettings({ ...DEFAULT_SETTINGS, hasCompletedDemo: true });
    setRealBatch([]);
    setRealReceipts(seedReceipts);
    void saveReceipts(seedReceipts);
    setActiveReceiptId(null);
    setSessionUnlocked(true);
    saveSessionUnlocked(true);
    showNotice('Sample clinic data restored.', 'ok');
  }, [showNotice]);

  // Controlled demo sandbox lifecycle
  const dismissDemoOffer = useCallback(() => {
    setShowDemoOffer(false);
    setRealSettings((prev) => ({ ...prev, hasCompletedDemo: true }));
  }, []);

  const startDemo = useCallback(() => {
    tabBeforeDemoRef.current = activeTabRef.current;
    setShowDemoOffer(false);
    setSettingsOpen(false);
    setActiveReceiptId(null);
    setUndoSnapshot(null);
    setNotice(null);

    setSandboxItems(
      realItemsRef.current.map((item) => ({ ...item, barcodes: [...item.barcodes] }))
    );
    setSandboxSections(realSectionsRef.current.map((s) => ({ ...s })));
    setSandboxReceipts(realReceiptsRef.current.map((r) => ({ ...r })));
    setSandboxBatch([]);
    setIsDemoActive(true);
    setDemoStep(0);
    setTabDirection('back');
    setActiveTabState('home');
  }, []);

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

  const dataValue = useMemo<ClinicDataContextValue>(
    () => ({
      items,
      itemsById,
      sections,
      settings,
      incomingBatch,
      restockBuckets,
      expiringSoon,
    }),
    [items, itemsById, sections, settings, incomingBatch, restockBuckets, expiringSoon]
  );

  const receiptsValue = useMemo<ClinicReceiptsContextValue>(
    () => ({
      receipts,
      pendingReceipts,
      loggedReceipts,
    }),
    [receipts, pendingReceipts, loggedReceipts]
  );

  const uiValue = useMemo<ClinicUIContextValue>(
    () => ({
      activeTab,
      tabDirection,
      activeReceiptId,
      highlightedItemId,
      isSettingsOpen,
      infoModalTab,
      isPreviewInfoOpen,
      isWaitingQueueOpen,
      isLocked,
      isDemoActive,
      demoStep,
      showDemoOffer,
    }),
    [
      activeTab,
      tabDirection,
      activeReceiptId,
      highlightedItemId,
      isSettingsOpen,
      infoModalTab,
      isPreviewInfoOpen,
      isWaitingQueueOpen,
      isLocked,
      isDemoActive,
      demoStep,
      showDemoOffer,
    ]
  );

  const noticeValue = useMemo<ClinicNoticeContextValue>(
    () => ({
      notice,
      undoAvailable: undoSnapshot !== null,
    }),
    [notice, undoSnapshot]
  );

  const actionsValue = useMemo<ClinicActionsContextValue>(
    () => ({
      setActiveTab,
      openReceipt,
      closeReceipt,
      jumpToShelfItem,
      clearHighlightedItem,
      setSettingsOpen,
      setInfoModalTab,
      setPreviewInfoOpen,
      setWaitingQueueOpen,
      unlockSession,
      lockSessionNow,
      showNotice,
      dismissNotice,
      undoLastAction,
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
      dismissDemoOffer,
      startDemo,
      setDemoStep,
      endDemo,
    }),
    [
      setActiveTab,
      openReceipt,
      closeReceipt,
      jumpToShelfItem,
      clearHighlightedItem,
      setPreviewInfoOpen,
      unlockSession,
      lockSessionNow,
      showNotice,
      dismissNotice,
      undoLastAction,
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
      dismissDemoOffer,
      startDemo,
      endDemo,
    ]
  );

  return (
    <ClinicActionsContext.Provider value={actionsValue}>
      <ClinicDataContext.Provider value={dataValue}>
        <ClinicReceiptsContext.Provider value={receiptsValue}>
          <ClinicUIContext.Provider value={uiValue}>
            <ClinicNoticeContext.Provider value={noticeValue}>
              {children}
            </ClinicNoticeContext.Provider>
          </ClinicUIContext.Provider>
        </ClinicReceiptsContext.Provider>
      </ClinicDataContext.Provider>
    </ClinicActionsContext.Provider>
  );
}

export function useClinicData(): ClinicDataContextValue {
  const ctx = useContext(ClinicDataContext);
  if (!ctx) throw new Error('useClinicData must be used within ClinicProvider');
  return ctx;
}

export function useClinicReceipts(): ClinicReceiptsContextValue {
  const ctx = useContext(ClinicReceiptsContext);
  if (!ctx) throw new Error('useClinicReceipts must be used within ClinicProvider');
  return ctx;
}

export function useClinicUI(): ClinicUIContextValue {
  const ctx = useContext(ClinicUIContext);
  if (!ctx) throw new Error('useClinicUI must be used within ClinicProvider');
  return ctx;
}

export function useClinicNotice(): ClinicNoticeContextValue {
  const ctx = useContext(ClinicNoticeContext);
  if (!ctx) throw new Error('useClinicNotice must be used within ClinicProvider');
  return ctx;
}

export function useClinicActions(): ClinicActionsContextValue {
  const ctx = useContext(ClinicActionsContext);
  if (!ctx) throw new Error('useClinicActions must be used within ClinicProvider');
  return ctx;
}

export function useClinic(): ClinicContextValue {
  const data = useClinicData();
  const receipts = useClinicReceipts();
  const ui = useClinicUI();
  const notice = useClinicNotice();
  const actions = useClinicActions();
  return useMemo(
    () => ({
      ...data,
      ...receipts,
      ...ui,
      ...notice,
      ...actions,
    }),
    [data, receipts, ui, notice, actions]
  );
}
