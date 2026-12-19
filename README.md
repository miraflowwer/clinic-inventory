<p align="center">
  <img src="public/icon.svg" alt="Orogo Surgical Medical Clinic Inventory emblem" width="112" />
</p>

<h1 align="center">Orogo Surgical Medical Clinic Inventory</h1>

<p align="center">
  Offline-first progressive web app for a community surgical clinic, built to replace paper notebooks during tight 6:00 AM to 12:00 PM shifts.
</p>

<p align="center">
  <a href="https://miraflowwer.github.io/clinic-inventory/">
    <img src="https://img.shields.io/badge/LIVE_DEMO-Open_Clinic_App-246B47?style=for-the-badge&logo=googlechrome&logoColor=FFFDF8" alt="Open Live Demo" />
  </a>
</p>

<p align="center">
  <a href="#the-story"><img src="https://img.shields.io/badge/Built_From-Grade_12_STEM_OJT-A67C52?style=flat-square" alt="Built From Grade 12 STEM OJT" /></a>
  <a href="#engineering-highlights"><img src="https://img.shields.io/badge/Storage-100%25_Offline_PWA-1F4E8C?style=flat-square" alt="100% Offline PWA" /></a>
  <a href="#run-locally"><img src="https://img.shields.io/badge/Tests-17_Passing-246B47?style=flat-square" alt="17 Passing Tests" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-1B2A4A?style=flat-square" alt="Apache 2.0 License" /></a>
</p>

<p align="center">
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React_19-1B2A4A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-1F4E8C?style=for-the-badge&logo=typescript&logoColor=FFFDF8" alt="TypeScript" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS_4-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS 4" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=FFFDF8" alt="Vite 8" /></a>
  <a href="https://github.com/zxing-js/browser"><img src="https://img.shields.io/badge/ZXing_Scanner-A67C52?style=for-the-badge&logo=zxing&logoColor=FFFDF8" alt="ZXing Scanner" /></a>
  <a href="https://developer.chrome.com/docs/workbox"><img src="https://img.shields.io/badge/Workbox_PWA-246B47?style=for-the-badge&logo=pwa&logoColor=FFFDF8" alt="Workbox PWA" /></a>
</p>

<p align="center">
  <a href="#run-locally">Run Locally</a> •
  <a href="#the-story">The Story</a> •
  <a href="#core-workflows">Workflows</a> •
  <a href="#engineering-highlights">Engineering</a> •
  <a href="#repository-structure">Structure</a> •
  <a href="#faq">FAQ</a>
</p>

---

## Run Locally

Want to try it right away without installing anything? Open the **[Live Demo](https://miraflowwer.github.io/clinic-inventory/)** on your phone, tablet, or desktop browser. It comes pre-loaded with 22 realistic clinic items, 6 sample delivery slips, a built-in test barcode bar, and a sandboxed 8-step interactive tour (`Watch demo`).

### Prerequisites

- [Bun](https://bun.sh/) (recommended, matches the committed `bun.lock`) or [Node.js](https://nodejs.org/) 22+ with `pnpm`

### Quick Start

```bash
git clone https://github.com/miraflowwer/clinic-inventory.git
cd clinic-inventory
bun install
bun run dev
```

Open `http://localhost:3000` in your browser. To test on a phone or tablet over the same Wi-Fi network, visit your machine's local IP address on port `3000`.

<table align="center">
  <thead>
    <tr>
      <th>Command</th>
      <th>Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>bun run dev</code></td>
      <td>Starts the Vite dev server on port <code>3000</code> (network accessible via <code>0.0.0.0</code>)</td>
    </tr>
    <tr>
      <td><code>bun run lint</code></td>
      <td>Runs strict TypeScript typechecking (<code>tsc --noEmit</code>)</td>
    </tr>
    <tr>
      <td><code>bun run test</code></td>
      <td>Runs all 17 unit tests covering tour spotlight geometry and camera fallbacks</td>
    </tr>
    <tr>
      <td><code>bun run build</code></td>
      <td>Builds the production PWA bundle with Workbox precaching into <code>dist/</code></td>
    </tr>
    <tr>
      <td><code>bun run preview</code></td>
      <td>Serves the production bundle locally for offline and install testing</td>
    </tr>
  </tbody>
</table>
<p align="center"><em>Available project scripts defined in <code>package.json</code>.</em></p>

---

## The Story

During Grade 12 STEM Senior High School, I completed a 30-day on-the-job training (OJT) at **Orogo Surgical Medical Clinic** near Sugartowne, a small community clinic run by a licensed general surgeon and physician offering affordable check-ups and treatments. I started building an inventory system for them back then, left it unfinished when the internship ended, and returned to finish it properly as a freshman Computer Science student at **Quezon City University (QCU)**.

### Observing the Real Bottleneck

Small clinics abandon generic inventory software because it treats them like a full hospital. Watching the clinic's real schedule shaped every decision in this app:

- **Tight 6:00 AM to 12:00 PM shift:** By noon, the doctor, pharmacist, and nurse all leave for other commitments. Any workflow that requires sitting down after closing gets skipped.
- **Shared phone or tablet, unreliable Wi-Fi:** The clinic has limited desktop access, so every primary control must work with one thumb on a phone or quick taps on a shared tablet, even offline.
- **Deliveries disrupt active clinic hours:** Supplier drop-offs and supply runs arrive before, during, or right at the end of the morning shift. Pausing to copy paper delivery slips into a notebook slows down patient flow.
- **Paper notebooks and visual shelf checks:** The pharmacist already checks shelves visually on weekends or before/after shifts and inspects expiry dates physically when picking a box.

### Design Trade-Offs Based on Field Observation

<table align="center">
  <thead>
    <tr>
      <th>Workflow Decision</th>
      <th>Traditional Clinic ERP</th>
      <th>Orogo Clinic Inventory</th>
      <th>Why It Fits the Clinic</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Stock Deduction</strong></td>
      <td>Live tablet-by-tablet entry during consults</td>
      <td>Whole-unit counts + fast <strong>Shelf Check</strong></td>
      <td>Staff never stop patient care to tap <code>-10 tablets</code>; weekend sweeps reset counts in minutes</td>
    </tr>
    <tr>
      <td><strong>Busy Deliveries</strong></td>
      <td>Mandatory form entry at arrival</td>
      <td><strong>Park Receipt</strong> photo now, split-screen log later</td>
      <td>Captures the paper slip in 5 seconds during a rush; logged calmly when free</td>
    </tr>
    <tr>
      <td><strong>Expiration Dates</strong></td>
      <td>Mandatory batch/lot fields on every item</td>
      <td>Strictly optional <code>MM/YYYY</code> + multi-lot support</td>
      <td>Matches real staff habits while still letting them track expensive or slow-moving meds</td>
    </tr>
    <tr>
      <td><strong>Staff Access</strong></td>
      <td>Per-user email/password logins</td>
      <td>Optional 4-digit PIN unlocked once per shift</td>
      <td>Eliminates repeated login friction for a 2-person team sharing one device</td>
    </tr>
    <tr>
      <td><strong>Scope</strong></td>
      <td>Billing, EHR, and accounting bundled in</td>
      <td>Physical stock only</td>
      <td>Zero patient PII liability and faster daily screens</td>
    </tr>
  </tbody>
</table>
<p align="center"><em>Core product trade-offs derived from 30 days of clinic observation.</em></p>

---

## Core Workflows

1. **Home (Restock Radar):** Opens directly into live stock status with zero marketing splash screen. Surfaces only **Out of stock** and **Running low** items plus a banner whenever parked delivery slips are waiting. One tap on **Copy restock list** formats clean plain text ready to paste into Messenger or Viber.
2. **Receive (Deliveries & Supply Runs):** Offers two fast paths side by side. **Scan box** opens the back camera to increment incoming counts with a gentle Web Audio beep and a 1-second duplicate-scan cooldown (unknown barcodes prompt once to link to an existing item or create a new one). **Park receipt** snaps and compresses a photo of a paper delivery slip for later split-screen logging (zoomable slip on top, batch controls below). Committing a batch includes a 5-second **Undo** safety net.
3. **Shelf Check (Weekend & Shift Count):** Mirrors the physical clinic layout with a connected segmented filter (`All`, `Pharmacy`, `Surgical`, `Supplies`). Staff skip unchanged rows, tap `-` / `+` for instant auto-save (highlighting rows updated today), or tap the count directly to open a large numeric keypad.
4. **Watch Demo (Sandboxed 8-Step Tour):** Anchored in the bottom thumb zone beside **Settings**. Runs an interactive spotlight walkthrough across every screen in an isolated state clone so new or relief staff can practice tapping without touching real clinic numbers.
5. **Settings & Local Backup:** Plain-language controls for toggling the 4-digit shift PIN, renaming shelf sections, adjusting default low-stock thresholds, exporting CSV spreadsheets, and saving/restoring validated JSON backups.

---

## Engineering Highlights

- **100% Offline-First Local Persistence:** Structured inventory, sections, and settings live under versioned `localStorage` keys with corruption guards (`src/storage/localDb.ts`), while compressed receipt images (max `1280px` width, JPEG `0.75`) are stored in `IndexedDB` (`orogo_clinic_media_v1`) with an automatic `localStorage` fallback.
- **Dual-Engine Barcode Scanner with Camera Fallback:** Uses the native browser `BarcodeDetector` API when supported and falls back to `@zxing/browser` (code-split into its own `zxing-scanner` chunk so initial load stays fast). Includes explicit back-camera constraint probing (`src/utils/cameraFallback.ts`) plus a test scan bar for desktop browsers without a rear camera.
- **Thumb-Zone Ergonomics & Tactile Notebook Design:** Built around one-handed mobile reach (`390x844`) and landscape tablet split panes (`>= 900px`). Uses a warm stationery palette (`#F6EEDB` paper, `#1B2A4A` surgical navy ink, `#F2B441` marigold CTA) with strict WCAG AA contrast, 2 font families (`Nunito` + `Plus Jakarta Sans`), `tabular-nums`, and `@media (prefers-reduced-motion: reduce)` support. See [docs/DESIGN.md](docs/DESIGN.md).
- **Performance & Code Splitting:** Lazy-loads modals, drawers, settings, PIN lock, and the interactive demo tour (`src/App.tsx`), splits vendor chunks (`react-vendor`, `icons-vendor`, `zxing-scanner`), and pre-caches all assets via Workbox. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Repository Structure

<table align="center">
  <thead>
    <tr>
      <th>Path</th>
      <th>Responsibility</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><a href="src/App.tsx"><code>src/App.tsx</code></a></td>
      <td>Root provider wiring, adaptive motion hook, and lazy-loaded sheets/modals</td>
    </tr>
    <tr>
      <td><a href="src/context/ClinicContext.tsx"><code>src/context/ClinicContext.tsx</code></a></td>
      <td>Centralized inventory state, 5-second undo buffer, shift lock, and demo sandbox isolation</td>
    </tr>
    <tr>
      <td><a href="src/components/home/RestockRadar.tsx"><code>src/components/home/RestockRadar.tsx</code></a></td>
      <td>Home tab showing parked receipts, out-of-stock/low items, and one-tap restock copy</td>
    </tr>
    <tr>
      <td><a href="src/components/receive/"><code>src/components/receive/</code></a></td>
      <td>Delivery logging, dual-engine barcode scanner, receipt capture, waiting queue, and split-screen slip view</td>
    </tr>
    <tr>
      <td><a href="src/components/shelf/"><code>src/components/shelf/</code></a></td>
      <td>Shelf Check visual count view, slide-up numeric keypad, and 4-field item editor</td>
    </tr>
    <tr>
      <td><a href="src/components/demo/ControlledDemoTour.tsx"><code>src/components/demo/ControlledDemoTour.tsx</code></a></td>
      <td>Sandboxed 8-step interactive spotlight walkthrough across mobile and tablet layouts</td>
    </tr>
    <tr>
      <td><a href="src/components/settings/SettingsSheet.tsx"><code>src/components/settings/SettingsSheet.tsx</code></a></td>
      <td>Shift PIN toggle, shelf section manager, alert defaults, and JSON/CSV backup controls</td>
    </tr>
    <tr>
      <td><a href="src/storage/localDb.ts"><code>src/storage/localDb.ts</code></a></td>
      <td>Versioned <code>localStorage</code> and <code>IndexedDB</code> persistence with safe error fallbacks</td>
    </tr>
    <tr>
      <td><a href="src/utils/"><code>src/utils/</code></a></td>
      <td>Backup I/O, canvas image compression, Web Audio beep, restock formatter, camera fallback, and unit tests</td>
    </tr>
    <tr>
      <td><a href="docs/ARCHITECTURE.md"><code>docs/ARCHITECTURE.md</code></a></td>
      <td>System architecture, offline data flow, code splitting, and testing strategy</td>
    </tr>
    <tr>
      <td><a href="docs/DESIGN.md"><code>docs/DESIGN.md</code></a></td>
      <td>Tactile Clinic Notebook visual tokens, typography discipline, and responsive ergonomics</td>
    </tr>
    <tr>
      <td><a href=".github/workflows/pages.yml"><code>.github/workflows/pages.yml</code></a></td>
      <td>CI pipeline running typecheck, unit tests, production build, and GitHub Pages deployment</td>
    </tr>
  </tbody>
</table>
<p align="center"><em>Clickable map of the repository layout and documentation.</em></p>

---

## FAQ

<details>
<summary><strong>Why build an offline-first app with no backend server?</strong></summary>
<p>Small community clinics rarely have dedicated IT staff, paid cloud subscriptions, or reliable Wi-Fi. Storing inventory directly on the shared clinic tablet with one-tap JSON/CSV backups guarantees zero hosting costs, instant load times at 6:00 AM, and full control over clinic records.</p>
</details>

<details>
<summary><strong>What is real vs. simulated in the hosted Live Demo?</strong></summary>
<p>Everything runs live in your browser: real <code>localStorage</code> and <code>IndexedDB</code> persistence, real camera barcode scanning (when granted camera access on HTTPS), real receipt photo compression, and real JSON/CSV downloads. The app ships with 22 realistic seed items, 6 sample delivery slips, and a test-scan bar inside the scanner modal so reviewers on a laptop without medicine boxes can test every scan path immediately.</p>
</details>

<details>
<summary><strong>Does this app store any patient medical records or billing data?</strong></summary>
<p>No. Patient records, prescriptions, and cashiering are intentionally excluded to avoid health-data privacy liability and keep daily inventory screens fast and clutter-free.</p>
</details>

<details>
<summary><strong>How does barcode scanning behave across different phones and browsers?</strong></summary>
<p>The scanner checks for the browser's native <code>BarcodeDetector</code> API first and falls back to <code>@zxing/browser</code> when unavailable (such as on Safari/Firefox). If camera permission is denied or no rear camera exists, staff can switch straight to manual search or use the built-in test scan triggers.</p>
</details>

<details>
<summary><strong>How can the clinic move their data to a new tablet?</strong></summary>
<p>Open <strong>Settings</strong>, tap <strong>Download backup file (JSON)</strong>, transfer the file (or send it via Messenger/Viber), and use <strong>Restore from backup file</strong> on the new device. The importer validates the schema before replacing local state.</p>
</details>

---

<p align="center">
  Built by <a href="https://github.com/miraflowwer">Gabriel Ardee Laraño</a> • Inspired by OJT at Orogo Surgical Medical Clinic
</p>
