# Medical Clinic Inventory System

Use Node.js 24+ with npm or pnpm for the barcode library.
The Pages workflow uses Bun with a frozen lockfile.
Keep all three lockfiles in sync through their package managers.
Keep workbox-window directly available for the virtual PWA entry.

## Checks

- Install with `pnpm install --frozen-lockfile` or `npm ci`.
- Run `pnpm lint` to check TypeScript.
- Run `pnpm test` for the utility suites.
- Run `pnpm build` to verify PWA bundling.

## Browser behavior

Inventory belongs to the current browser profile.
Preserve validation for restored backups and local storage.
Keep receipt image storage separate from inventory records.
Preserve the manual search path when camera access fails.
Use sample stock and receipts in walkthroughs.
Keep the Contact control accessible at phone widths.
Use block variants for navigation media queries containing commas.

## Walkthroughs

Keep the README focused on decisions visitors can try.
Use captioned GIFs of the working demo for featured workflows.
Keep FAQ answers in individual details elements.
Omit directory trees and repository structure sections.
Check relative media links after renaming assets.
