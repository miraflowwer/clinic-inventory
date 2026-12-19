# Architecture Overview

This document explains the client-side architecture, persistence layer, barcode scanning pipeline, and testing strategy for the Orogo Surgical Medical Clinic Inventory web app.

## Architectural Principles

1. **Zero-backend, offline-first execution:** All application state, media, and backups operate locally inside the browser so clinic staff never depend on clinic Wi-Fi or external servers.
2. **Isolated training sandbox:** The interactive 8-step tour (`ControlledDemoTour`) runs against an in-memory clone of clinic state inside `ClinicContext`, ensuring practice taps never mutate real stock counts or parked receipts.
3. **Progressive enhancement for device hardware:** Rear-camera barcode scanning, native `BarcodeDetector`, `IndexedDB`, clipboard access, and Web Audio feedback each have deterministic fallbacks when unsupported or blocked.

## Application Layers

```text
+-------------------------------------------------------------------+
| UI Views & Sheets                                                 |
| RestockRadar | ReceiveView | ShelfCheckView | Settings | DemoTour |
+-------------------------------------------------------------------+
                                |
                                v
+-------------------------------------------------------------------+
| State & Sandbox Layer (src/context/ClinicContext.tsx)             |
| Split contexts (Items, Receipts, UI, Actions) + 5s Undo buffer    |
+-------------------------------------------------------------------+
                                |
          +---------------------+---------------------+
          v                                           v
+---------------------------+           +---------------------------+
| Structured Persistence    |           | Media & Hardware Utils    |
| src/storage/localDb.ts    |           | cameraFallback.ts         |
| localStorage + IndexedDB  |           | imageCompress.ts          |
| backupIO.ts (JSON / CSV)  |           | audioFeedback.ts          |
+---------------------------+           +---------------------------+
```

## Persistence Strategy (`src/storage/localDb.ts`)

- **Versioned `localStorage` keys:** Items (`orogo_clinic_v1_items`), shelf sections (`orogo_clinic_v1_sections`), clinic settings (`orogo_clinic_v1_settings`), and session unlock state are read and written inside `try/catch` guards with shape validation.
- **Receipt media in `IndexedDB`:** Captured paper delivery slips are compressed on an offscreen `<canvas>` (`src/utils/imageCompress.ts`, max width `1280px`, JPEG quality `0.75`) and saved in `orogo_clinic_media_v1` (`parked_receipts` object store). If `IndexedDB` is unavailable (such as private browsing restrictions), the storage adapter falls back to `localStorage`.
- **Portable backups (`src/utils/backupIO.ts`):** Users can export a versioned JSON snapshot (`version: 1`) or a CSV spreadsheet. Restoring validates section references, unit enums, and numeric bounds before replacing local state.

## Barcode Scanning Pipeline

1. **Camera selection (`src/utils/cameraFallback.ts`):** Builds ordered `getUserMedia` constraint steps preferring the rear (`environment`) camera, detects front-camera fallbacks on laptops, and surfaces a clear notice (`BackCameraNotice.tsx`) when only a front webcam is available.
2. **Dual decoder engine:** Uses the native browser `BarcodeDetector` API when available, and lazy-loads `@zxing/browser` otherwise.
3. **Duplicate-scan protection:** Enforces a `1000ms` per-barcode cooldown (`SCAN_COOLDOWN_MS`) paired with an `880Hz` 90ms Web Audio tone (`src/utils/audioFeedback.ts`) so lingering hands do not double-count boxes.
4. **Unknown barcode linking:** Unrecognized codes prompt once to bind the barcode to an existing item's `barcodes[]` array (supporting multiple supplier packaging variants per item) or create a new item pre-filled with that code.

## Bundle Splitting & PWA Caching (`vite.config.ts`)

- **Lazy-loaded surfaces:** `PinUnlockScreen`, `ControlledDemoTour`, `WaitingQueueDrawer`, `SettingsSheet`, `PreviewInfoModal`, and `CameraScannerModal` are dynamically imported so the opening Restock Radar renders immediately.
- **Vendor chunks:** `react-vendor`, `icons-vendor`, and `zxing-scanner` are separated in Rollup `manualChunks`.
- **Service Worker:** `vite-plugin-pwa` (Workbox `autoUpdate`) precaches static assets (`js`, `css`, `html`, `svg`, `png`, `webp`) and caches Google Fonts (`Nunito`, `Plus Jakarta Sans`) with `CacheFirst` for reliable offline launches.

## Testing

Unit tests use Node's built-in `node:test` runner executed via `tsx`:

```bash
bun run test
```

Current test suites:
- `src/utils/cameraFallback.test.ts` (rear-camera detection and constraint step ordering)
- `src/utils/tourSpotlight.test.ts` (viewport profile classification, SVG spotlight cutout paths, and collision-safe card placement across portrait mobile, landscape phone, tablet, and desktop viewports)
