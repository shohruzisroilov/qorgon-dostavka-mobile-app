import { authedRequest } from './client';
import type {
  AnalyticsDto,
  BalanceDto,
  BalanceTransactionDto,
  CourierDto,
  MyStoreDto,
  Page,
  RawAnalyticsDto,
  StoreDto,
} from './types';

/**
 * Rolga tegishli ish maydoni: do'kon, kuryer, balans, statistika.
 *
 * Bularning har biri uchun alohida fayl ochish mumkin edi, lekin
 * hammasi bir-uch funksiyadan iborat va bitta ekranda birga
 * ishlatiladi — bo'lib tashlash faqat import ro'yxatini uzaytirardi.
 */

// ─────────────────────────────────────────────────────────────────────
// Do'konlar
// ─────────────────────────────────────────────────────────────────────

/**
 * Mijozga ko'rinadigan do'konlar — bir sahifa.
 *
 * Server ro'yxatni MIJOZNING MAHALLASI bo'yicha filtrlaydi va mahalla
 * tanlanmagan bo'lsa 403 qaytaradi — shuning uchun bu chaqiruv
 * onboarding tugagach ma'noga ega bo'ladi.
 *
 * `raw: true` — `meta` kerak: ekran skroll pastiga yetganda keyingi
 * sahifani shu yerdan biladi. Sahifasiz chaqiruvda server sukutiga
 * (20 ta) tushib qolinardi va 21-do'kon umuman ko'rinmasdi.
 */
export async function listStores(
  page: number,
  limit = 10,
  signal?: AbortSignal,
): Promise<Page<StoreDto>> {
  return authedRequest<Page<StoreDto>>(`/stores?page=${page}&limit=${limit}`, {
    signal,
    raw: true,
  });
}

export async function getMyStore(signal?: AbortSignal): Promise<MyStoreDto> {
  return authedRequest<MyStoreDto>('/stores/me', { signal });
}

/**
 * Do'kon smenasi.
 *
 * Yopiq do'kon mijoz ro'yxatida ko'rinadi, lekin unga buyurtma
 * berib bo'lmaydi. Ya'ni bu tugma "ishga tayyorman" degani.
 */
export async function setStoreOpen(isOpen: boolean): Promise<void> {
  await authedRequest<void>(isOpen ? '/stores/me/open' : '/stores/me/close', {
    method: 'POST',
  });
}

// ─────────────────────────────────────────────────────────────────────
// Kuryerlar
// ─────────────────────────────────────────────────────────────────────

export async function getMyCourier(signal?: AbortSignal): Promise<CourierDto> {
  return authedRequest<CourierDto>('/couriers/me', { signal });
}

export async function setCourierOnline(isOnline: boolean): Promise<void> {
  await authedRequest<void>('/couriers/me/online', {
    method: 'POST',
    body: { isOnline },
  });
}

// ─────────────────────────────────────────────────────────────────────
// Balans
// ─────────────────────────────────────────────────────────────────────

export async function getMyBalance(signal?: AbortSignal): Promise<BalanceDto> {
  return authedRequest<BalanceDto>('/balances/me', { signal });
}

export async function listMyTransactions(
  page: number,
  limit = 10,
  signal?: AbortSignal,
): Promise<Page<BalanceTransactionDto>> {
  return authedRequest<Page<BalanceTransactionDto>>(
    `/balances/me/transactions?page=${page}&limit=${limit}`,
    { signal, raw: true },
  );
}

// ─────────────────────────────────────────────────────────────────────
// Statistika
// ─────────────────────────────────────────────────────────────────────

/**
 * Kunlik/oylik/yillik natija.
 *
 * Do'kon endpoint'i `revenue`, kuryerniki `earnings` kalitini
 * qaytaradi. Ularni SHU YERDA yagona `amount` ga keltiramiz — aks
 * holda farq ekranlarga tarqalib, har biri ikkala kalitni bilishi
 * kerak bo'lardi.
 */
export async function getAnalytics(
  isStoreOwner: boolean,
  signal?: AbortSignal,
): Promise<AnalyticsDto | null> {
  const raw = await authedRequest<RawAnalyticsDto | null>(
    isStoreOwner ? '/store/analytics' : '/courier/analytics',
    { signal },
  );

  if (!raw) return null;

  const pick = (period: RawAnalyticsDto['today']) => ({
    count: period?.count ?? 0,
    amount: period?.earnings ?? period?.revenue ?? '0',
  });

  return { today: pick(raw.today), month: pick(raw.month), year: pick(raw.year) };
}
