import type { OrderStatus } from './types';

/**
 * Real-time protokoli.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Manba: `qorgon-dostavka/packages/types/src/realtime.ts`
 *
 *  `types.ts` dagi kabi QO'LDA sinxronlanadi. Bu yerda faqat ilova
 *  ISHLATADIGAN qismi bor — server yuboradigan har bir maydonni
 *  ko'chirish moslikni saqlashni qiyinlashtirardi va foyda bermasdi.
 * ══════════════════════════════════════════════════════════════════════
 */

// ─────────────────────────────────────────────────────────────────────
// Freym turlari
// ─────────────────────────────────────────────────────────────────────

export const RealtimeEvent = {
  ORDER_CREATED: 'ORDER_CREATED',
  /** Do'konga yangi buyurtma tushdi — tasdiqlash kutilmoqda. */
  STORE_ORDER_RECEIVED: 'STORE_ORDER_RECEIVED',
  STORE_ORDER_ACCEPTED: 'STORE_ORDER_ACCEPTED',
  STORE_ORDER_REJECTED: 'STORE_ORDER_REJECTED',
  COURIER_ORDER_ASSIGNED: 'COURIER_ORDER_ASSIGNED',
  COURIER_ORDER_ACCEPTED: 'COURIER_ORDER_ACCEPTED',
  COURIER_ORDER_REJECTED: 'COURIER_ORDER_REJECTED',
  /** Mahalladagi takliflar ro'yxati o'zgardi — faqat "yangila" signali. */
  COURIER_POOL_CHANGED: 'COURIER_POOL_CHANGED',
  ORDER_STATUS_CHANGED: 'ORDER_STATUS_CHANGED',
  ORDER_TIMER_TICK: 'ORDER_TIMER_TICK',
  ORDER_TIMER_EXPIRED: 'ORDER_TIMER_EXPIRED',
  BALANCE_CHANGED: 'BALANCE_CHANGED',
} as const;

export type RealtimeEventName = (typeof RealtimeEvent)[keyof typeof RealtimeEvent];

/** Protokol freym'lari — domen hodisasi emas. */
export const RealtimeControl = {
  /** client → server: ulanishdan keyingi BIRINCHI xabar. */
  AUTH: 'AUTH',
  /** server → client: auth o'tdi, oqim boshlandi. */
  READY: 'READY',
  PING: 'PING',
  PONG: 'PONG',
  ERROR: 'ERROR',
} as const;

/**
 * Domen hodisasining konverti.
 *
 * `seq` — monoton o'suvchi raqam. Uzilishdan keyin client oxirgi
 * ko'rganini yuboradi va server o'tkazib yuborilganlarni qayta
 * jo'natadi. Busiz kuryer lift ichida "sizga buyurtma" xabarini
 * butunlay boy berardi.
 */
export interface RealtimeEnvelope<T = unknown> {
  seq: number;
  type: RealtimeEventName;
  ts: string;
  data: T;
}

// ─────────────────────────────────────────────────────────────────────
// Payload'lar
// ─────────────────────────────────────────────────────────────────────

export interface OrderEventPayload {
  orderId: string;
  orderCode: string;
  status: OrderStatus;
  storeId: string;
  storeName: string;
  courierId: string | null;
  courierName: string | null;
  totalAmount: string;
  customerName: string | null;
  customerPhone: string | null;
  deliveryAddress: string | null;
  updatedAt: string;
}

export interface OrderStatusChangedPayload extends OrderEventPayload {
  fromStatus: OrderStatus | null;
  reason: string | null;
}

export interface OrderTimerPayload {
  orderId: string;
  orderCode: string;
  expiresAt: string | null;
  /** Qolgan soniya. 0 — muddat tugadi. */
  remainingSeconds: number;
}

export interface BalanceChangedPayload {
  balanceId: string;
  storeId: string | null;
  courierId: string | null;
  delta: string;
  amount: string;
  currency: string;
  reason: string;
  /** `false` — yangi buyurtma qabul qilinmaydi. */
  isSufficient: boolean;
  occurredAt: string;
}

// ─────────────────────────────────────────────────────────────────────
// Yopilish kodlari
// ─────────────────────────────────────────────────────────────────────

/** 4000–4999 — WebSocket standartida ilova uchun ajratilgan diapazon. */
export const RealtimeCloseCode = {
  UNAUTHORIZED: 4001,
  AUTH_TIMEOUT: 4002,
  /** Foydalanuvchi bloklangan. */
  FORBIDDEN: 4003,
  SESSION_REVOKED: 4004,
  HEARTBEAT_TIMEOUT: 4005,
  PROTOCOL_ERROR: 4006,
  /** Server o'chmoqda (deploy) — tez qayta ulanish kerak. */
  GOING_AWAY: 4007,
} as const;

/**
 * Bu kodlarda qayta ulanmaymiz.
 *
 * Bloklangan foydalanuvchi uchun qayta urinish holatni o'zgartirmaydi,
 * faqat serverni behuda yuklaydi va batareyani yeydi.
 */
export const NON_RETRYABLE_CLOSE_CODES: readonly number[] = [RealtimeCloseCode.FORBIDDEN];
