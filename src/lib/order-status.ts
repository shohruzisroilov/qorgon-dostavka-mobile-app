import { OrderStatus } from '@/api/types';
import { Colors } from '@/theme/tokens';

/**
 * Buyurtma bosqichining YOZUVI va RANGI.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Ikkalasi ham Mini App bilan bir xil bo'lishi SHART.
 *
 *  Bitta buyurtma ikki ekranda turlicha nomlansa yoki turli rangda
 *  chiqsa, do'konchi ilova va Telegram orasida o'tganda xato o'qiydi.
 *
 *  Manba: `packages/shared/src/labels.ts` (yozuv) va
 *  `packages/design/src/order.tsx` (rang).
 * ══════════════════════════════════════════════════════════════════════
 */

const STATUS_LABEL: Record<OrderStatus, string> = {
  [OrderStatus.NEW]: 'Yangi',
  [OrderStatus.WAITING_FOR_STORE]: 'Javob kutilmoqda',
  [OrderStatus.STORE_ACCEPTED]: 'Qabul qilindi',
  [OrderStatus.COURIER_SEARCHING]: 'Kuryer qidirilmoqda',
  [OrderStatus.COURIER_ASSIGNED]: 'Kuryer kutilmoqda',
  [OrderStatus.IN_PROGRESS]: "Yo'lda",
  [OrderStatus.COMPLETED]: 'Yetkazildi',
  [OrderStatus.CANCELLED]: 'Bekor qilindi',
};

export type StatusTone = 'wait' | 'go' | 'done' | 'stop';

const STATUS_TONE: Record<OrderStatus, StatusTone> = {
  [OrderStatus.NEW]: 'wait',
  [OrderStatus.WAITING_FOR_STORE]: 'wait',
  [OrderStatus.STORE_ACCEPTED]: 'go',
  [OrderStatus.COURIER_SEARCHING]: 'wait',
  [OrderStatus.COURIER_ASSIGNED]: 'wait',
  [OrderStatus.IN_PROGRESS]: 'go',
  [OrderStatus.COMPLETED]: 'done',
  [OrderStatus.CANCELLED]: 'stop',
};

export const TONE_COLOR: Record<StatusTone, string> = {
  wait: Colors.wait,
  go: Colors.brand,
  done: Colors.done,
  stop: Colors.stop,
};

/** Noma'lum status kelsa xom qiymat qaytadi — yordam so'raganda foydali. */
export function statusLabel(status: OrderStatus, pickedUpAt?: string | null): string {
  if (status === OrderStatus.IN_PROGRESS) {
    return pickedUpAt ? "Yo'lda" : "Do'konga ketyapti";
  }
  return STATUS_LABEL[status] ?? status;
}

export function statusTone(status: OrderStatus, pickedUpAt?: string | null): StatusTone {
  if (status === OrderStatus.IN_PROGRESS && !pickedUpAt) {
    return 'wait';
  }
  return STATUS_TONE[status] ?? 'wait';
}

// ─────────────────────────────────────────────────────────────────────
// Bosqich chizig'i
// ─────────────────────────────────────────────────────────────────────

/** Buyurtma qo'ldan qo'lga o'tadi — chiziq shu yo'lni ko'rsatadi. */
export const RELAY_LABELS = ['Mijoz', "Do'kon", 'Kuryer', "Yo'lda", 'Yetkazildi'] as const;

/**
 * Hozir KIMNING NAVBATI (1..5), yoki 5 — hammasi tugadi.
 *
 * Undan kichik indekslar "o'tilgan" deb chiziladi. Bekor qilingan
 * buyurtma qayerda to'xtaganini bilsak o'sha yergacha, bilmasak —
 * do'kon bosqichigacha.
 */
export function activeSegment(status: OrderStatus, pickedUpAt?: string | null): number {
  switch (status) {
    case OrderStatus.NEW:
    case OrderStatus.WAITING_FOR_STORE:
      return 2;
    case OrderStatus.STORE_ACCEPTED:
    case OrderStatus.COURIER_SEARCHING:
    case OrderStatus.COURIER_ASSIGNED:
      return 3;
    case OrderStatus.IN_PROGRESS:
      return pickedUpAt ? 4 : 3;
    case OrderStatus.COMPLETED:
      return 5;
    default:
      return 0;
  }
}

/** Tarixdagi izohdan qavs ichidagi xom keylarni (masalan: (NEW), (WAITING_FOR_STORE)) tozalaydi. */
export function cleanNote(note?: string | null): string | null {
  if (!note) return null;
  const cleaned = note.replace(/\s*\([A-Z_]+\)/g, '').trim();
  return cleaned || null;
}
