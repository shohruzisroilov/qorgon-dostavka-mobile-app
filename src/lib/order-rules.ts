import { OrderStatus } from '@/api/types';

/**
 * Buyurtma qoidalari — server bilan BIR XIL javob berishi shart.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  "Mijoz bekor qila oladimi?" savoli ikki joyda so'raladi: server
 *  amalni rad etish uchun, ilova tugmani ko'rsatish uchun. Ular
 *  ajralib ketsa mijoz tugmani ko'radi, bosadi va xato oladi — yoki
 *  aksincha, haqli bo'lgani holda tugmani umuman ko'rmaydi.
 *
 *  Manba: `qorgon-dostavka/packages/shared/src/order-rules.ts`.
 *  O'zgartirishdan oldin u yerni tekshiring.
 * ══════════════════════════════════════════════════════════════════════
 */

/** DTO'da string, bazada Decimal — ikkalasi ham qabul qilinadi. */
type Amount = string | number | null | undefined;

/** Do'kon mahsulot summasini kiritganmi? */
export function hasStoreSetAmount(subtotalAmount: Amount): boolean {
  if (subtotalAmount === null || subtotalAmount === undefined) return false;

  const value = Number(subtotalAmount);
  return Number.isFinite(value) && value > 0;
}

/**
 * Mijoz buyurtmani bekor qila oladimi?
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Chegara — SUMMA, tasdiqlash emas.
 *
 *  Qabul qilish DARHOL va summasiz bo'ladi, ya'ni "do'kon qabul
 *  qilgunga qadar" chegarasi bexosdan berilgan buyurtmani bir necha
 *  soniyada bekor qilib bo'lmaydigan holatga o'tkazib yuborardi.
 *
 *  Haqiqiy chegara — do'kon summani kiritgan payt: shundan boshlab
 *  bekor qilish uning zarariga o'tadi.
 * ══════════════════════════════════════════════════════════════════════
 */
export function canCustomerCancelOrder(order: {
  status: OrderStatus;
  subtotalAmount?: Amount;
}): boolean {
  const beforeStoreStartsPreparing =
    order.status === OrderStatus.NEW ||
    order.status === OrderStatus.WAITING_FOR_STORE ||
    order.status === OrderStatus.STORE_ACCEPTED;

  if (!beforeStoreStartsPreparing) return false;

  // Kuryer topilmay STORE_ACCEPTED ga QAYTGAN buyurtmada summa
  // allaqachon kiritilgan — u yana bekor qilinadigan bo'lib
  // qolmasligi kerak. Shuning uchun status yolg'iz yetarli emas.
  return !hasStoreSetAmount(order.subtotalAmount);
}

/**
 * Do'konchi buyurtmani rad eta / bekor qila oladimi?
 *
 * Do'konchi faqat MAHSULOT SUMMASINI KIRITGUNGA QADAR buyurtmani
 * bekor/rad eta oladi. Summa kiritilgandan keyin do'konchi buyurtmani
 * bekor qila olmaydi.
 */
export function canStoreCancelOrder(order: {
  status: OrderStatus;
  subtotalAmount?: Amount;
}): boolean {
  const isCancelableStatus =
    order.status === OrderStatus.WAITING_FOR_STORE ||
    order.status === OrderStatus.STORE_ACCEPTED;

  if (!isCancelableStatus) return false;

  return !hasStoreSetAmount(order.subtotalAmount);
}
