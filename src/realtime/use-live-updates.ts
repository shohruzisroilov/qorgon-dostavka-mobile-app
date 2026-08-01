import { useEffect, useState } from 'react';

import {
  RealtimeEvent,
  type BalanceChangedPayload,
  type OrderEventPayload,
  type OrderStatusChangedPayload,
  type OrderTimerPayload,
} from '@/api/realtime-types';
import { formatMoney } from '@/lib/format';
import { playAlert } from './alert';
import { sendSystemNotification } from './notifications';
import { useRealtime, type RealtimeStatus } from './use-realtime';

/**
 * Kuryerga ko'rsatiladigan summa — kiritilgan bo'lsa.
 *
 * Do'kon buyurtmani tayyorlaganda summani kiritadi, lekin kuryerni
 * undan OLDIN ham biriktirishi mumkin (`STORE_ACCEPTED → COURIER_ASSIGNED`).
 * O'shanda summa 0 bo'ladi va uni ko'rsatish kuryerni "tekin ish"
 * degan xulosaga olib kelardi.
 */
function amountSuffix(totalAmount: string): string {
  return Number(totalAmount) > 0 ? ` · ${formatMoney(totalAmount)} so'm` : '';
}

/**
 * Real-time hodisalarni ilova holatiga bog'laydi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Bu qatlam ikki narsa qiladi: bildirishnoma ko'rsatadi va
 *  "ma'lumotni qayta yukla" deb so'raydi. NIMA yuklanishini u
 *  bilmaydi va bilishi ham kerak emas — shuning uchun `onRefresh`
 *  tashqaridan beriladi.
 *
 *  Hodisa turlari ro'yxati bitta ekranda ko'rinadi: yangisi
 *  qo'shilganda uni qayerga yozish kerakligi shubhasiz.
 * ══════════════════════════════════════════════════════════════════════
 */

export interface LiveNotification {
  message: string;
  sub: string;
  /** Banner rangi — muhim xabar ajralib tursin. */
  urgent: boolean;
}

export interface LiveUpdates {
  realtimeStatus: RealtimeStatus;
  notification: LiveNotification | null;
  dismissNotification: () => void;
  /** Tasdiqlash taymeri: `orderId` → qolgan soniya. */
  orderTimers: Record<string, number>;
}

export function useLiveUpdates(params: {
  accessToken: string | null;
  role: string | undefined;
  onRefresh: () => void;
}): LiveUpdates {
  const { accessToken, role, onRefresh } = params;

  const [notification, setNotification] = useState<LiveNotification | null>(null);
  const [orderTimers, setOrderTimers] = useState<Record<string, number>>({});

  const { status: realtimeStatus } = useRealtime({
    accessToken,
    role,
    handlers: {
      onEvent: (type, data) => {
        // Payload shakli server bilan birga e'lon qilingan
        // (`realtime-types.ts`), shuning uchun bu yerda `any` emas.
        // Nom o'zgarsa typecheck aynan shu joyda qizaradi.
        const payload = data as OrderEventPayload &
          OrderStatusChangedPayload &
          OrderTimerPayload &
          BalanceChangedPayload;

        switch (type) {
          case RealtimeEvent.STORE_ORDER_RECEIVED:
            setNotification({
              message: 'Yangi buyurtma keldi!',
              sub: `${payload.customerName ?? 'Mijoz'} · tasdiqlash muddati ketmoqda.`,
              urgent: true,
            });
            sendSystemNotification('Yangi buyurtma keldi!', `${payload.customerName ?? 'Mijoz'} · tasdiqlash muddati ketmoqda.`, 'new-order');
            playAlert('new-order');
            onRefresh();
            break;

          case RealtimeEvent.STORE_ORDER_ACCEPTED:
            setNotification({
              message: "Do'kon buyurtmani qabul qildi!",
              sub: `«${payload.storeName}» tez orada qo'ng'iroq qiladi.`,
              urgent: false,
            });
            sendSystemNotification("Do'kon buyurtmani qabul qildi!", `«${payload.storeName}» tez orada qo'ng'iroq qiladi.`, 'info');
            playAlert('info');
            onRefresh();
            break;

          case RealtimeEvent.STORE_ORDER_REJECTED:
            setNotification({
              message: 'Buyurtma bekor qilindi',
              sub: payload.reason ? `Sabab: ${payload.reason}` : `«${payload.storeName}» buyurtmani qabul qilmadi.`,
              urgent: true,
            });
            sendSystemNotification('Buyurtma bekor qilindi', payload.reason ? `Sabab: ${payload.reason}` : `«${payload.storeName}» buyurtmani qabul qilmadi.`, 'info');
            playAlert('info');
            onRefresh();
            break;

          case RealtimeEvent.COURIER_ORDER_ASSIGNED:
            setNotification({
              message: 'Sizga yangi buyurtma biriktirildi!',
              sub: `Do'kon: ${payload.storeName}${amountSuffix(payload.totalAmount)}`,
              urgent: true,
            });
            sendSystemNotification('Sizga yangi buyurtma biriktirildi!', `Do'kon: ${payload.storeName}${amountSuffix(payload.totalAmount)}`, 'new-order');
            playAlert('new-order');
            onRefresh();
            break;

          case RealtimeEvent.COURIER_ORDER_ACCEPTED:
            setNotification({
              message: 'Kuryer buyurtmani qabul qildi!',
              sub: `Kuryer: ${payload.courierName}`,
              urgent: false,
            });
            sendSystemNotification('Kuryer buyurtmani qabul qildi!', `Kuryer: ${payload.courierName}`, 'info');
            playAlert('info');
            onRefresh();
            break;

          case RealtimeEvent.COURIER_ORDER_REJECTED:
            setNotification({
              message: 'Kuryer buyurtmani rad etdi!',
              sub: 'Buyurtma yana bo\'sh — yangi kuryer izlanmoqda.',
              urgent: true,
            });
            sendSystemNotification('Kuryer buyurtmani rad etdi!', 'Buyurtma yana bo\'sh — yangi kuryer izlanmoqda.', 'info');
            playAlert('info');
            onRefresh();
            break;

          case RealtimeEvent.ORDER_TIMER_TICK:
            setOrderTimers((prev) => ({
              ...prev,
              [payload.orderId]: payload.remainingSeconds,
            }));
            break;

          case RealtimeEvent.ORDER_TIMER_EXPIRED:
            setNotification({
              message: 'Buyurtma muddati tugadi!',
              sub: 'Javob berilmagani uchun avtomatik bekor qilindi.',
              urgent: true,
            });
            sendSystemNotification('Buyurtma muddati tugadi!', 'Javob berilmagani uchun avtomatik bekor qilindi.', 'info');
            playAlert('info');
            setOrderTimers((prev) => {
              const next = { ...prev };
              delete next[payload.orderId];
              return next;
            });
            onRefresh();
            break;

          case RealtimeEvent.BALANCE_CHANGED:
            if (!payload.isSufficient) {
              setNotification({
                message: 'Balans chegaradan pastga tushdi!',
                sub: "Yangi buyurtmalar qabul qilinmaydi. Balansni to'ldiring.",
                urgent: true,
              });
              sendSystemNotification('Balans chegaradan pastga tushdi!', "Yangi buyurtmalar qabul qilinmaydi. Balansni to'ldiring.", 'info');
              playAlert('info');
            }
            onRefresh();
            break;

          case RealtimeEvent.COURIER_POOL_CHANGED:
          case RealtimeEvent.ORDER_STATUS_CHANGED:
          case RealtimeEvent.ORDER_CREATED:
            // Jimgina yangilash: begona kuryer olgan taklif bizda
            // osilib qolmasin.
            onRefresh();
            break;
        }
      },
      onResync: onRefresh,
    },
  });

  /**
   * Server tick'lari 30 soniyada bir keladi — orasini o'zimiz sanaymiz.
   *
   * Busiz sanoq 30 soniyaga bir sakrab turgandek ko'rinardi. Har
   * tick'da server qiymati ustidan yozadi, ya'ni mahalliy hisob
   * chalg'itmaydi.
   */
  const hasActiveTimers = Object.keys(orderTimers).length > 0;

  useEffect(() => {
    if (!hasActiveTimers) return;

    const id = setInterval(() => {
      setOrderTimers((prev) => {
        const next: Record<string, number> = {};
        for (const [orderId, seconds] of Object.entries(prev)) {
          if (seconds > 0) next[orderId] = seconds - 1;
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [hasActiveTimers]);

  return {
    realtimeStatus,
    notification,
    dismissNotification: () => setNotification(null),
    orderTimers,
  };
}
