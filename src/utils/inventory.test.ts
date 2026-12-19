import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyIncomingBatch,
  buildLoggedReceiptItems,
  computeBatchTotalUnits,
  findItemByBarcode,
  formatExpiryShort,
  getExpiringSoonItems,
  getExpiryStatus,
  getLocalDateString,
  getReceiptTotalUnits,
  getRestockBuckets,
  getTabSlideDirection,
  linkBarcodeToItem,
  parseOptionalExpiry,
  updateItemQuantity,
  upsertBatchEntry,
} from './inventoryMath';
import { formatRestockText } from './restockFormatter';
import { buildBackupCsv, buildBackupPayload, parseBackupJson } from './backupIO';
import type { ClinicSettings, InventoryItem, ShelfSection } from '../types/inventory';

const sampleSections: ShelfSection[] = [
  { id: 'pharmacy', name: 'Pharmacy', order: 0 },
  { id: 'surgical', name: 'Surgical', order: 1 },
];

const sampleSettings: ClinicSettings = {
  pinEnabled: false,
  pinCode: '1234',
  defaultMinThreshold: 2,
  hasCompletedDemo: true,
  soundEnabled: true,
};

function makeItems(): InventoryItem[] {
  return [
    {
      id: 'gloves',
      name: 'Surgical Gloves (Medium)',
      sectionId: 'surgical',
      unit: 'box',
      quantity: 0,
      minThreshold: 3,
      barcodes: ['480001100101'],
      updatedAt: '2026-12-01T06:00:00.000Z',
    },
    {
      id: 'amox',
      name: 'Amoxicillin 500mg',
      sectionId: 'pharmacy',
      unit: 'box',
      quantity: 1,
      minThreshold: 3,
      barcodes: ['480001100201'],
      updatedAt: '2026-12-01T06:00:00.000Z',
    },
    {
      id: 'para',
      name: 'Paracetamol 500mg',
      sectionId: 'pharmacy',
      unit: 'box',
      quantity: 6,
      minThreshold: 3,
      barcodes: ['480001100202'],
      updatedAt: '2026-12-01T06:00:00.000Z',
    },
  ];
}

test('getRestockBuckets separates empty, low, and stocked items cleanly', () => {
  const buckets = getRestockBuckets(makeItems());
  assert.equal(buckets.outOfStock.length, 1);
  assert.equal(buckets.outOfStock[0].id, 'gloves');
  assert.equal(buckets.runningLow.length, 1);
  assert.equal(buckets.runningLow[0].id, 'amox');
});

test('upsertBatchEntry adds, increments, and removes entries at zero', () => {
  let batch = upsertBatchEntry([], 'gloves', 1);
  assert.deepEqual(batch, [{ itemId: 'gloves', quantityToAdd: 1 }]);
  batch = upsertBatchEntry(batch, 'gloves', 3);
  assert.equal(batch[0].quantityToAdd, 4);
  assert.equal(computeBatchTotalUnits(batch), 4);
  batch = upsertBatchEntry(batch, 'gloves', -4);
  assert.equal(batch.length, 0);
});

test('applyIncomingBatch adds quantities, keeps optional expiry, and stamps today', () => {
  const now = new Date(2026, 11, 19, 8, 30);
  const updated = applyIncomingBatch(
    makeItems(),
    [{ itemId: 'gloves', quantityToAdd: 4, optionalExpiry: '08/2028' }],
    now
  );
  const gloves = updated.find((i) => i.id === 'gloves')!;
  assert.equal(gloves.quantity, 4);
  assert.equal(gloves.optionalExpiry, '08/2028');
  assert.equal(gloves.lastCheckedDate, getLocalDateString(now));
  assert.equal(updated.find((i) => i.id === 'amox')!.quantity, 1);
});

test('updateItemQuantity clamps negative numbers to zero', () => {
  const updated = updateItemQuantity(makeItems(), 'amox', -5);
  assert.equal(updated.find((i) => i.id === 'amox')!.quantity, 0);
});

test('findItemByBarcode and linkBarcodeToItem handle linking cleanly', () => {
  const items = makeItems();
  assert.equal(findItemByBarcode(items, '480001100101')?.id, 'gloves');
  assert.equal(findItemByBarcode(items, '999999'), undefined);

  const relinked = linkBarcodeToItem(items, 'para', '480009999999');
  assert.equal(findItemByBarcode(relinked, '480009999999')?.id, 'para');

  const moved = linkBarcodeToItem(relinked, 'amox', '480009999999');
  assert.equal(findItemByBarcode(moved, '480009999999')?.id, 'amox');
});

test('formatRestockText produces plain Messenger-friendly summary', () => {
  const text = formatRestockText(makeItems(), new Date(2026, 11, 19));
  assert.match(text, /Orogo Clinic restock list/);
  assert.match(text, /Out of stock:/);
  assert.match(text, /Surgical Gloves \(Medium\): 0 left \(order 3 boxes\)/);
  assert.match(text, /Running low:/);
  assert.match(text, /Amoxicillin 500mg: 1 box left \(order 2 boxes\)/);
});

test('backup export and restore parser round-trip and reject invalid JSON', () => {
  const payload = buildBackupPayload(makeItems(), sampleSections, sampleSettings);
  const raw = JSON.stringify(payload);
  const parsed = parseBackupJson(raw);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.payload.items.length, 3);
    assert.equal(parsed.payload.sections.length, 2);
  }

  const bad = parseBackupJson('{not json');
  assert.equal(bad.ok, false);

  const missing = parseBackupJson(JSON.stringify({ version: 1 }));
  assert.equal(missing.ok, false);

  const csv = buildBackupCsv(makeItems(), sampleSections);
  assert.match(csv, /^Item Name,Shelf Section,Unit,Current Count/);
  assert.match(csv, /Surgical Gloves \(Medium\),Surgical,box,0,3/);
});

test('buildLoggedReceiptItems snapshots names, units, and totals for saved receipts', () => {
  const logged = buildLoggedReceiptItems(makeItems(), [
    { itemId: 'gloves', quantityToAdd: 3, optionalExpiry: '05/2028' },
    { itemId: 'amox', quantityToAdd: 2 },
    { itemId: 'missing-id', quantityToAdd: 9 },
  ]);
  assert.equal(logged.length, 2);
  assert.equal(logged[0].name, 'Surgical Gloves (Medium)');
  assert.equal(logged[0].unit, 'box');
  assert.equal(logged[0].quantity, 3);
  assert.equal(logged[0].optionalExpiry, '05/2028');
  assert.equal(
    getReceiptTotalUnits({
      id: 'r1',
      createdAt: '2026-12-19T06:00:00.000Z',
      imageDataUrl: '',
      label: 'Test',
      status: 'logged',
      loggedItems: logged,
    }),
    5
  );
});

test('getTabSlideDirection orders tabs left-to-right for fluid transitions', () => {
  assert.equal(getTabSlideDirection('home', 'receive'), 'forward');
  assert.equal(getTabSlideDirection('receive', 'shelf'), 'forward');
  assert.equal(getTabSlideDirection('shelf', 'receive'), 'back');
  assert.equal(getTabSlideDirection('shelf', 'home'), 'back');
});

test('expiry helpers detect expired, expiring soon, and far-future optional dates', () => {
  assert.deepEqual(parseOptionalExpiry('01/2027'), { year: 2027, month: 1 });
  assert.deepEqual(parseOptionalExpiry('2027-02'), { year: 2027, month: 2 });
  assert.equal(parseOptionalExpiry('13/2027'), null);
  assert.equal(formatExpiryShort('01/2027'), 'Jan 2027');

  const now = new Date(2026, 11, 19); // Dec 2026
  assert.equal(getExpiryStatus('11/2026', now, 2), 'expired');
  assert.equal(getExpiryStatus('12/2026', now, 2), 'soon');
  assert.equal(getExpiryStatus('02/2027', now, 2), 'soon');
  assert.equal(getExpiryStatus('08/2027', now, 2), 'ok');

  const items = makeItems();
  items[0].optionalExpiry = '11/2026';
  items[2].optionalExpiry = '01/2027';
  items[1].optionalExpiry = '09/2028';

  const expiring = getExpiringSoonItems(items, now, 2);
  assert.equal(expiring.length, 2);
  assert.equal(expiring[0].status, 'expired');
  assert.equal(expiring[0].label, 'Nov 2026');
  assert.equal(expiring[1].status, 'soon');
  assert.equal(expiring[1].label, 'Jan 2027');

  const text = formatRestockText(items, now);
  assert.match(text, /Expiring soon:/);
  assert.match(text, /Surgical Gloves \(Medium\): Expired Nov 2026/);
  assert.match(text, /Paracetamol 500mg: Exp Jan 2027/);
});
