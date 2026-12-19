import { EXPIRING_SOON_MONTHS, formatUnitLabel } from '../constants/config';
import type { InventoryItem } from '../types/inventory';
import { getExpiringSoonItems, getRestockBuckets } from './inventoryMath';

export function formatRestockText(items: InventoryItem[], date: Date = new Date()): string {
  const { outOfStock, runningLow } = getRestockBuckets(items);
  const expiring = getExpiringSoonItems(items, date, EXPIRING_SOON_MONTHS);
  const dateLabel = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (outOfStock.length === 0 && runningLow.length === 0 && expiring.length === 0) {
    return `Orogo Clinic restock list (${dateLabel})\nAll shelves are stocked today.`;
  }

  const lines: string[] = [`Orogo Clinic restock list (${dateLabel})`];

  if (outOfStock.length > 0) {
    lines.push('', 'Out of stock:');
    for (const item of outOfStock) {
      const target = Math.max(1, item.minThreshold);
      lines.push(
        `- ${item.name}: 0 left (order ${target} ${formatUnitLabel(item.unit, target)})`
      );
    }
  }

  if (runningLow.length > 0) {
    lines.push('', 'Running low:');
    for (const item of runningLow) {
      const suggested = Math.max(1, item.minThreshold - item.quantity);
      const leftLabel = `${item.quantity} ${formatUnitLabel(item.unit, item.quantity)}`;
      lines.push(
        `- ${item.name}: ${leftLabel} left (order ${suggested} ${formatUnitLabel(item.unit, suggested)})`
      );
    }
  }

  if (expiring.length > 0) {
    lines.push('', 'Expiring soon:');
    for (const entry of expiring) {
      const tag = entry.status === 'expired' ? 'Expired' : 'Exp';
      lines.push(`- ${entry.item.name}: ${tag} ${entry.label}`);
    }
  }

  return lines.join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to textarea fallback
    }
  }

  if (typeof document === 'undefined') return false;

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function shareRestockText(
  title: string,
  text: string
): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to clipboard copy when share fails or is blocked in desktop iframes
    }
  }

  const copied = await copyTextToClipboard(text);
  return copied ? 'copied' : 'failed';
}
