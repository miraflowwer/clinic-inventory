# Design System: Tactile Clinic Notebook

This document defines the visual tokens, typography rules, and responsive ergonomics used across the Orogo Surgical Medical Clinic Inventory web app.

## Visual Direction

The interface is modeled after a warm clinic stationery notebook rather than a sterile hospital spreadsheet. It opens directly into the live workspace with no marketing hero banner so staff can check stock or log a delivery within seconds at 6:00 AM.

## Color Tokens (`src/index.css`)

All foreground and background combinations are chosen to meet WCAG AA contrast (`>= 4.5:1`).

<table align="center">
  <thead>
    <tr>
      <th>Token</th>
      <th>Hex</th>
      <th>Role</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>--bg-page</code></td>
      <td><code>#F6EEDB</code></td>
      <td>Warm stationery paper canvas with subtle 3% WebP grain</td>
    </tr>
    <tr>
      <td><code>--bg-surface</code></td>
      <td><code>#FFFDF8</code></td>
      <td>Primary paper sheet for lists, forms, and drawers</td>
    </tr>
    <tr>
      <td><code>--bg-surface-subtle</code></td>
      <td><code>#F0E6CE</code></td>
      <td>Segmented tracks, secondary inputs, and updated-today row tint</td>
    </tr>
    <tr>
      <td><code>--accent-binder</code></td>
      <td><code>#A67C52</code></td>
      <td>Stationery binder tab accent on primary sheet headers</td>
    </tr>
    <tr>
      <td><code>--text-primary</code></td>
      <td><code>#1B2A4A</code></td>
      <td>Deep surgical navy ink for headings, primary text, and icons</td>
    </tr>
    <tr>
      <td><code>--text-muted</code></td>
      <td><code>#526075</code></td>
      <td>Units, helper text, and secondary icons</td>
    </tr>
    <tr>
      <td><code>--border-hairline</code></td>
      <td><code>#E2D6BC</code></td>
      <td>Warm 1px dividers separating flat rows without nested card cages</td>
    </tr>
    <tr>
      <td><code>--accent-primary</code></td>
      <td><code>#F2B441</code></td>
      <td>Primary thumb-zone CTA (always paired with <code>#1B2A4A</code> ink)</td>
    </tr>
    <tr>
      <td><code>--accent-secondary</code></td>
      <td><code>#1F4E8C</code></td>
      <td>Active navigation state and focus highlights (paired with <code>#FFFDF8</code>)</td>
    </tr>
    <tr>
      <td><code>--status-empty</code></td>
      <td><code>#B83227</code></td>
      <td>Out-of-stock semantic indicator</td>
    </tr>
    <tr>
      <td><code>--status-low</code></td>
      <td><code>#9A5B00</code></td>
      <td>Running-low and waiting-receipt semantic indicator</td>
    </tr>
    <tr>
      <td><code>--status-ok</code></td>
      <td><code>#246B47</code></td>
      <td>Stocked-up state and save/copy confirmations</td>
    </tr>
  </tbody>
</table>
<p align="center"><em>Core CSS custom properties defined in <code>src/index.css</code>.</em></p>

## Typography Discipline

- **Strict 2-font system:** `Nunito` (`700`, `800`) for display headings and friendly numeric counts; `Plus Jakarta Sans` (`400`, `500`, `600`, `700`) for controls, item rows, and prose.
- **No third monospace font:** Stock counts, dates, and keypad digits use `font-variant-numeric: tabular-nums` on the active sans fonts.
- **3-size body scale:** `--text-heading` (`1.125rem`), `--text-body` (`1rem`), and `--text-sm` (`0.875rem`), with sentence-case labels throughout.

## Responsive Ergonomics

- **Mobile portrait (`390x844` baseline):** Built around one-handed thumb reach. Primary CTAs (`Copy restock list`, `Confirm and add stock`), the 3 main tabs (`Home`, `Receive`, `Shelf check`), and the utility controls (`Watch demo`, `Settings`) stay anchored in the lower thumb zone.
- **Tablet & desktop landscape (`>= 900px`):** Adapts into a two-pane layout with the persistent Restock Radar on the left and the active Receive or Shelf Check workspace on the right, paired with a single-row bottom dock.
- **Accessible motion:** Transitions animate explicit properties (`transform`, `opacity`, `background-color`, `border-color`) and respect `@media (prefers-reduced-motion: reduce)`.
