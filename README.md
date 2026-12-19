<p align="center">
  <img src="public/icon.svg" alt="Medical Clinic Inventory System emblem" width="112" />
</p>

<h1 align="center">Medical Clinic Inventory System</h1>

<p align="center">
  See what needs reordering, log deliveries from a phone, and flag expiring stock on a shared clinic tablet. Staff can keep working when Wi-Fi drops.
</p>

<p align="center">
  <strong>Interested in a similar system for your business?</strong><br />
  Email me at <a href="mailto:devflowwer@gmail.com">devflowwer@gmail.com</a> to discuss how your team manages inventory.
</p>

<p align="center">
  <a href="https://miraflowwer.github.io/clinic-inventory/">
    <img src="https://img.shields.io/badge/LIVE_DEMO-Open_Clinic_App-246B47?style=for-the-badge&logo=googlechrome&logoColor=FFFDF8" alt="Open Live Demo" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/miraflowwer/clinic-inventory/releases/latest"><img src="https://img.shields.io/github/v/release/miraflowwer/clinic-inventory?style=flat-square&amp;color=1F4E8C" alt="Latest release" /></a>
  <a href="https://github.com/miraflowwer/clinic-inventory/actions/workflows/pages.yml"><img src="https://img.shields.io/github/actions/workflow/status/miraflowwer/clinic-inventory/pages.yml?branch=main&amp;style=flat-square&amp;label=deployment" alt="GitHub Pages deployment status on main" /></a>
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
  <a href="#showcase">Showcase</a> •
  <a href="#the-story">The Story</a> •
  <a href="#design-and-architecture">Design and Architecture</a> •
  <a href="#faq">FAQ</a>
</p>

## Run Locally

Try the [live demo](https://miraflowwer.github.io/clinic-inventory/) with sample stock and receipts, or clone the app. Choose one package manager. Use Node.js 24+ for npm or pnpm to meet the barcode library's engine requirement.

```bash
git clone https://github.com/miraflowwer/clinic-inventory.git
cd clinic-inventory
```

<table align="center">
  <tr><th>Tool</th><th>Install</th><th>Start</th><th>Verify</th></tr>
  <tr><td>pnpm</td><td><code>pnpm install --frozen-lockfile</code></td><td><code>pnpm dev</code></td><td><code>pnpm lint &amp;&amp; pnpm test &amp;&amp; pnpm build</code></td></tr>
  <tr><td>npm</td><td><code>npm ci</code></td><td><code>npm run dev</code></td><td><code>npm run lint &amp;&amp; npm test &amp;&amp; npm run build</code></td></tr>
  <tr><td>Bun</td><td><code>bun install --frozen-lockfile</code></td><td><code>bun run dev</code></td><td><code>bun run lint &amp;&amp; bun run test &amp;&amp; bun run build</code></td></tr>
</table>
<p align="center"><em>Open <a href="http://localhost:3000">localhost:3000</a>. All 33 tests passed locally, including 17 camera and guided tour tests.</em></p>

## Showcase

### Decide what to reorder

<p align="center">
  <a href="https://miraflowwer.github.io/clinic-inventory/"><img src="docs/assets/stock.gif" width="900" alt="Scroll through stock alerts and expand Running low and Expiring soon." /></a>
</p>
<p align="center"><em>Check how much stock is left, then scroll down to see which batches expire next.</em></p>

### Pick up a delivery after an interruption

<p align="center">
  <a href="https://miraflowwer.github.io/clinic-inventory/"><img src="docs/assets/slips.gif" width="900" alt="Open a waiting receipt, zoom in and add one unit of sterile gauze to the draft." /></a>
</p>
<p align="center"><em>Open the next waiting slip and zoom into the supplier’s photo while entering stock on the same screen.</em></p>

## The Story

At Orogo Surgical Medical Clinic, the morning shift ran from 6 a.m. to noon. A supplier could arrive just as the team was about to leave. Copying each line into a notebook meant either slowing down the clinic or leaving a stack of slips for the next shift.

During 30 days at the clinic, I saw how much the team already learned from a quick look at the shelves. I kept that rhythm in the software. Staff can photograph a delivery now, enter it later, and see which items still need attention before the next supply run.

The demo runs on one shared device. If you need to track stock across branches, approve orders, or combine reports, [email me](mailto:devflowwer@gmail.com) and tell me how your team handles deliveries today.

## What I learned

I initially treated receiving a delivery as one task. Watching the morning shift showed me that taking the boxes and checking every line on the slip can happen hours apart. A photo lets someone get back to work quickly, but it also creates a loose end. That’s why I put the number of waiting receipts on the home screen and made each slip reopen beside the stock form.

Keeping the records on a shared tablet made it possible to work through a Wi-Fi outage. I also had to think about what happens when that tablet gets replaced. A downloadable backup and a way to restore it became part of the handover.

## Design and Architecture

The interface borrows its warm paper background and navy type from a clinic notebook. Nunito gives counts visual weight. Plus Jakarta Sans keeps item labels compact. Tabular digits keep numbers aligned as quantities change.

```mermaid
flowchart LR
  A[Phone or tablet] --> B[Stock and receipt workspace]
  C[Barcode scan] --> D[Browser detector or ZXing]
  D --> B
  E[Manual search] --> B
  B --> F[Stock and settings]
  F --> G[(localStorage)]
  B --> H[Compressed receipt photos]
  H --> I[(IndexedDB)]
  H -. Storage fallback .-> G
  B --> J[JSON backup or CSV export]
  K[Service worker] --> L[Cached app files]
  L --> A
  style B fill:#FFFDF8,color:#1B2A4A,stroke:#A67C52
  style J fill:#F2B441,color:#1B2A4A,stroke:#A67C52
  style D fill:#1F4E8C,color:#FFFDF8
```

<p align="center"><em>Amber marks the main action. Blue marks active controls. The service worker caches the app while the browser stores inventory on the device.</em></p>

On phones, the main actions sit within thumb reach. At 900 px and above, the restock list stays visible beside the active task. Status labels distinguish empty, low, and stocked items even without color. Motion follows the device’s reduced-motion preference.

## FAQ

<details>
<summary><strong>Why build an offline-first app with no backend server?</strong></summary>
<p>The app can reopen offline after the first successful cache. Clearing browser data can erase inventory. Keep current JSON backups and use a single shared device unless you add synchronization.</p>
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
<p>Open <strong>Settings</strong>, tap <strong>Download backup file (JSON)</strong>, transfer the file, and use <strong>Restore from backup file</strong> on the new device. The importer validates the schema before replacing local state.</p>
</details>

---

<p align="center">
  Built by <a href="https://github.com/miraflowwer">Gabriel Ardee Laraño</a>
</p>
