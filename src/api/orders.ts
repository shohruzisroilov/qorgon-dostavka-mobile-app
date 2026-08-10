import { authedRequest } from './client';
import type { OrderDetailDto, OrderDto, Page } from './types';

/**
 * Buyurtma endpoint'lari.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  BITTA RO'YXAT, UCHTA MA'NO
 *
 *  `GET /orders` har uchala rolga bir xil chaqiriladi, lekin server
 *  qamrovni O'ZI hal qiladi: mijozga o'z buyurtmalari, do'konchiga
 *  o'z do'koniniki, kuryerga unga biriktirilgan va mahallasidagi
 *  bo'sh takliflar.
 *
 *  Shuning uchun bu yerda rolga oid filtr YO'Q va bo'lmasligi ham
 *  kerak: client filtri xavfsizlik bermaydi, faqat serverdagi
 *  qoidadan ajralib ketadigan ikkinchi nusxa yaratardi.
 * ══════════════════════════════════════════════════════════════════════
 */

export async function listOrders(
  page: number,
  limit = 10,
  signal?: AbortSignal,
): Promise<Page<OrderDto>> {
  return authedRequest<Page<OrderDto>>(`/orders?page=${page}&limit=${limit}`, {
    signal,
    raw: true,
  });
}

export async function getOrder(orderId: string, signal?: AbortSignal): Promise<OrderDetailDto> {
  return authedRequest<OrderDetailDto>(`/orders/${orderId}`, { signal });
}

// ─────────────────────────────────────────────────────────────────────
// Mijoz
// ─────────────────────────────────────────────────────────────────────

export interface CreateOrderInput {
  storeId: string;
  deliveryAddress?: string;
  customerNote?: string;
}

/**
 * Buyurtma yaratadi.
 *
 * Bu "savat" emas — mahsulot ro'yxati YO'Q. Mijoz do'konni tanlaydi,
 * do'kon esa unga qo'ng'iroq qilib nima kerakligini so'raydi va
 * summani keyin kiritadi. Shuning uchun tanada faqat `storeId`.
 */
export async function createOrder(input: CreateOrderInput): Promise<OrderDto> {
  return authedRequest<OrderDto>('/orders', { method: 'POST', body: input });
}

export async function cancelOrder(orderId: string, reason?: string): Promise<void> {
  await authedRequest<void>(`/orders/${orderId}/cancel`, {
    method: 'POST',
    body: { reason },
  });
}

// ─────────────────────────────────────────────────────────────────────
// Do'kon egasi
// ─────────────────────────────────────────────────────────────────────

/** Qabul qilish — SUMMASIZ va darhol. Tasdiqlash taymeri to'xtaydi. */
export async function confirmOrder(orderId: string): Promise<void> {
  await authedRequest<void>(`/orders/${orderId}/confirm`, { method: 'POST' });
}

/**
 * Kuryer chaqiradi.
 *
 * Birinchi marta mahsulot summasi kiritiladi. Kuryer topilmay
 * buyurtma qaytgan bo'lsa summa allaqachon bor — shuning uchun
 * parametr ixtiyoriy.
 */
export async function markOrderReady(orderId: string, subtotalAmount?: string): Promise<void> {
  await authedRequest<void>(`/orders/${orderId}/ready`, {
    method: 'POST',
    body: subtotalAmount === undefined ? {} : { subtotalAmount },
  });
}

export async function updateOrderSubtotal(orderId: string, subtotalAmount: string): Promise<void> {
  await authedRequest<void>(`/orders/${orderId}/subtotal`, {
    method: 'POST',
    body: { subtotalAmount },
  });
}

export async function rejectOrder(orderId: string, reason: string): Promise<void> {
  await authedRequest<void>(`/orders/${orderId}/reject`, {
    method: 'POST',
    body: { reason },
  });
}

// `POST /orders/:id/assign-courier` serverda BOR, lekin ilova uni
// chaqirmaydi: do'konchi kuryerni qo'lda tanlamaydi (qarang
// `store-dashboard.tsx`). U admin panelining ishi.

// ─────────────────────────────────────────────────────────────────────
// Kuryer
// ─────────────────────────────────────────────────────────────────────

export async function acceptOrder(orderId: string): Promise<void> {
  await authedRequest<void>(`/orders/${orderId}/accept`, { method: 'POST' });
}

export async function rejectAssignment(orderId: string): Promise<void> {
  await authedRequest<void>(`/orders/${orderId}/reject-assignment`, { method: 'POST' });
}

export async function pickupOrder(orderId: string): Promise<void> {
  await authedRequest<void>(`/orders/${orderId}/pickup`, { method: 'POST' });
}

export async function deliverOrder(orderId: string): Promise<void> {
  await authedRequest<void>(`/orders/${orderId}/deliver`, { method: 'POST' });
}

/**
 * Buyurtmadan voz kechadi (do'kondan olishdan OLDIN).
 *
 * Mahsulot olingandan keyin bu yo'l yopiladi — server rad etadi. Aks
 * holda kuryer buyurtmani olib, keyin tashlab ketishi mumkin bo'lardi.
 */
export async function releaseOrder(orderId: string, reason: string): Promise<void> {
  await authedRequest<void>(`/orders/${orderId}/release`, {
    method: 'POST',
    body: { reason },
  });
}
