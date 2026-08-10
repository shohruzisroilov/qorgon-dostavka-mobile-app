import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { ApiError, NetworkError } from '@/api/http';
import * as orders from '@/api/orders';
import {
  RoleName,
  type BalanceDto,
  type CourierDto,
  type MyStoreDto,
  type OrderDto,
  type Page,
  type StoreDto,
} from '@/api/types';
import * as workspace from '@/api/workspace';
import { useSession } from '@/auth/use-session';
import { explainOrderError } from '@/lib/order-error';

/**
 * Ilova holati — bitta manba.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  SERVER HOLATI — react-query, UI HOLATI — useState
 *
 *  Mini App'da bu ajratish allaqachon qilingan: amal tugagach kesh
 *  yangilanadi va so'rovlar O'ZI qayta yuklanadi. Har yangi amal
 *  uchun "qayta yuklashni unutmaslik" talab qilinmaydi.
 *
 *  Rolga bog'liq so'rovlar `enabled` orqali faqat kerakli rolda
 *  ishga tushadi — do'konchi kuryer endpointini so'ramaydi va
 *  aksincha. Bu tejash uchun emas: noto'g'ri rolda ular 403
 *  qaytaradi va ekran xatoga to'lardi.
 * ══════════════════════════════════════════════════════════════════════
 */

/** Barcha so'rovlar shu prefiks ostida — bitta chaqiruv bilan yangilanadi. */
const APP_KEY = ['app'] as const;

/**
 * Bir sahifadagi do'kon soni.
 *
 * Buyurtmalar bilan bir xil (10): ikkalasi ham bitta skrollda yashaydi
 * va turli qadam bilan yuklanishi sakragan ko'rinardi.
 */
const STORES_PAGE_SIZE = 10;

/**
 * Ma'lumot holati.
 *
 * Real-time BU YERDA EMAS — u ildizdagi `RealtimeProvider` da yashaydi
 * va `useLive()` orqali olinadi. Sabab: bu hook bir nechta ekranda
 * chaqiriladi, soket esa butun ilova uchun bitta bo'lishi kerak.
 */
export interface AppState {
  role: string | undefined;
  isCustomer: boolean;
  isStoreOwner: boolean;
  isCourier: boolean;

  initialLoading: boolean;
  /**
   * Boshlang'ich ma'lumot YUKLANMADI — butun ekran xato holatiga o'tadi.
   *
   * Amal xatosi bu yerda EMAS: u `useOrderActions` da yashaydi.
   * Ikkalasi bitta o'zgaruvchida bo'lsa, "Ishni boshlash" bosilganda
   * chiqqan xato butun ekranni almashtirib qo'yardi.
   */
  loadError: string | null;

  /** Hozirgacha yuklangan do'konlar — skroll pastga tushgani sari o'sadi. */
  stores: StoreDto[];
  hasMoreStores: boolean;
  loadingMoreStores: boolean;
  loadMoreStores: () => void;

  storeData: MyStoreDto | null;
  courierData: CourierDto | null;
  balance: BalanceDto | null;

  orders: OrderDto[];
  hasMoreOrders: boolean;
  loadingMoreOrders: boolean;
  loadMoreOrders: () => void;

  refresh: () => void;
  /** Tortib yangilash indikatori uchun — fon yangilanishi ketyaptimi. */
  isRefreshing: boolean;
}

/**
 * Xatoni odam o'qiydigan matnga aylantiradi.
 *
 * `ApiError` va `NetworkError` da matn ALLAQACHON o'zbekcha va aniq
 * (server yozgan) — uni qayta yozish ma'noni yo'qotardi.
 */
function describeError(error: unknown, fallback: string): string {
  if (error instanceof NetworkError || error instanceof ApiError) return error.message;
  return fallback;
}

export function useAppState(): AppState {
  const { profile } = useSession();
  const queryClient = useQueryClient();

  const role = profile?.role.role;
  const isCustomer = role === RoleName.CUSTOMER;
  const isStoreOwner = role === RoleName.STORE_OWNER;
  const isCourier = role === RoleName.COURIER;
  const signedIn = profile !== null;

  /**
   * Bir nechta so'rovni bitta chaqiruv bilan yangilaydi.
   *
   * `order-detail` alohida kalitda yashaydi va `['app']` bilan
   * yangilanmaydi. Amal aynan buyurtma sahifasida bajarilsa (masalan
   * mijoz bekor qilsa), u eski holatni ko'rsatib turaverardi — tugma
   * joyida qolib, ikkinchi bosishda xato berardi.
   */
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: APP_KEY });
    void queryClient.invalidateQueries({ queryKey: ['order-detail'] });
  }, [queryClient]);

  // ── Rolga xos ma'lumot ────────────────────────────────────────────
  const dashboardQuery = useQuery({
    queryKey: [...APP_KEY, 'dashboard', role],
    enabled: signedIn && (isCustomer || isStoreOwner || isCourier),
    queryFn: async () => {
      if (isCustomer) {
        // Mijozda balans yo'q — komissiya do'kon va kuryerdan olinadi.
        // Do'konlar bu yerda EMAS: ular sahifalab yuklanadi (`storesQuery`).
        return { storeData: null, courierData: null, balance: null };
      }

      const [storeData, courierData, balance] = await Promise.all([
        isStoreOwner ? workspace.getMyStore() : Promise.resolve(null),
        isCourier ? workspace.getMyCourier() : Promise.resolve(null),
        workspace.getMyBalance(),
      ]);

      return { storeData, courierData, balance };
    },
  });

  // ── Do'konlar ─────────────────────────────────────────────────────
  //
  // Faqat mijozda: do'konchi va kuryer bu ro'yxatni ko'rmaydi.
  // Sahifalab yuklanadi — mahallada do'kon soni o'sganda ham
  // birinchi ekran bir xil tez ochilishi kerak.
  const storesQuery = useInfiniteQuery({
    queryKey: [...APP_KEY, 'stores'],
    enabled: signedIn && isCustomer,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => workspace.listStores(pageParam, STORES_PAGE_SIZE),
    getNextPageParam: (lastPage: Page<StoreDto>) => {
      const meta = lastPage.meta;
      if (!meta) return undefined;
      return meta.page < meta.totalPages ? meta.page + 1 : undefined;
    },
  });

  const storeList = storesQuery.data?.pages.flatMap((page) => page.data) ?? [];

  // ── Buyurtmalar ───────────────────────────────────────────────────
  //
  // Server qamrovni O'ZI hal qiladi: mijozga o'ziniki, do'konchiga
  // do'koniniki, kuryerga biriktirilganlari va mahalladagi bo'sh
  // takliflar. Shuning uchun bu yerda rol bo'yicha filtr yo'q.
  const ordersQuery = useInfiniteQuery({
    queryKey: [...APP_KEY, 'orders', role],
    enabled: signedIn && (isCustomer || isStoreOwner || isCourier),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => orders.listOrders(pageParam),
    getNextPageParam: (lastPage: Page<OrderDto>) => {
      const meta = lastPage.meta;
      if (!meta) return undefined;
      return meta.page < meta.totalPages ? meta.page + 1 : undefined;
    },
  });

  const orderList = ordersQuery.data?.pages.flatMap((page) => page.data) ?? [];

  const queryError = dashboardQuery.error ?? ordersQuery.error ?? storesQuery.error ?? null;

  return {
    role,
    isCustomer,
    isStoreOwner,
    isCourier,

    initialLoading:
      dashboardQuery.isLoading || ordersQuery.isLoading || storesQuery.isLoading,
    loadError: queryError ? describeError(queryError, "Ma'lumotni yuklab bo'lmadi") : null,

    stores: storeList,
    hasMoreStores: Boolean(storesQuery.hasNextPage),
    loadingMoreStores: storesQuery.isFetchingNextPage,
    loadMoreStores: () => void storesQuery.fetchNextPage(),

    storeData: dashboardQuery.data?.storeData ?? null,
    courierData: dashboardQuery.data?.courierData ?? null,
    balance: dashboardQuery.data?.balance ?? null,

    orders: orderList,
    hasMoreOrders: Boolean(ordersQuery.hasNextPage),
    loadingMoreOrders: ordersQuery.isFetchingNextPage,
    loadMoreOrders: () => void ordersQuery.fetchNextPage(),

    refresh,
    // Boshlang'ich yuklash bu yerga KIRMAYDI: u alohida ko'rsatiladi
    // (`initialLoading`), aks holda birinchi ochilishda ham tortib
    // yangilash aylanasi chiqib, ikkita indikator ko'rinardi.
    //
    // `isFetchingNextPage` ham kirmaydi: keyingi sahifa yuklanayotganda
    // yuqorida tortib yangilash aylanasi chiqishi noto'g'ri signal.
    isRefreshing:
      (dashboardQuery.isFetching && !dashboardQuery.isLoading) ||
      (storesQuery.isFetching && !storesQuery.isLoading && !storesQuery.isFetchingNextPage),
  };
}

/**
 * Buyurtma amallari — alohida hook.
 *
 * `useAppState` ni ular bilan to'ldirish uni yana yuz qatorga
 * uzaytirardi, holbuki ekranlarning aksariyati ma'lumotni O'QIYDI
 * va hech narsani o'zgartirmaydi.
 */
export function useOrderActions() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: APP_KEY });
    void queryClient.invalidateQueries({ queryKey: ['order-detail'] });
  }, [queryClient]);

  const mutation = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn().then(() => undefined),
    onMutate: () => setError(null),
    onError: (err: unknown) => setError(describeError(err, 'Amal bajarilmadi')),
    onSuccess: refresh,
  });

  const run = (fn: () => Promise<unknown>) => mutation.mutateAsync(fn).catch(() => undefined);

  return {
    loading: mutation.isPending,
    error,
    clearError: () => setError(null),

    // Mijoz
    /**
     * Buyurtma yaratadi va MUVAFFAQIYAT haqida xabar beradi.
     *
     * Boshqa amallardan farqi: natija chaqiruvchiga qaytariladi,
     * chunki ekran muvaffaqiyatda yopilishi, xatoda esa ochiq
     * qolishi kerak.
     */
    createOrder: async (input: orders.CreateOrderInput): Promise<boolean> => {
      try {
        await mutation.mutateAsync(() => orders.createOrder(input));
        return true;
      } catch (err) {
        // Buyurtma xatolari uchun serverning texnik matni yetarli
        // emas — `explainOrderError` uni harakatga aylantiradi.
        setError(explainOrderError(err));
        return false;
      }
    },
    cancelOrder: (orderId: string, reason?: string) =>
      run(() => orders.cancelOrder(orderId, reason)),

    // Do'kon egasi
    confirmOrder: (orderId: string) => run(() => orders.confirmOrder(orderId)),
    markOrderReady: (orderId: string, subtotalAmount?: string) =>
      run(() => orders.markOrderReady(orderId, subtotalAmount)),
    updateOrderSubtotal: (orderId: string, subtotalAmount: string) =>
      run(() => orders.updateOrderSubtotal(orderId, subtotalAmount)),
    rejectOrder: (orderId: string, reason: string) =>
      run(() => orders.rejectOrder(orderId, reason)),
    setStoreOpen: (isOpen: boolean) => run(() => workspace.setStoreOpen(isOpen)),

    // Kuryer
    acceptOrder: (orderId: string) => run(() => orders.acceptOrder(orderId)),
    rejectAssignment: (orderId: string) => run(() => orders.rejectAssignment(orderId)),
    pickupOrder: (orderId: string) => run(() => orders.pickupOrder(orderId)),
    deliverOrder: (orderId: string) => run(() => orders.deliverOrder(orderId)),
    releaseOrder: (orderId: string, reason: string) =>
      run(() => orders.releaseOrder(orderId, reason)),
    setCourierOnline: (isOnline: boolean) => run(() => workspace.setCourierOnline(isOnline)),
  };
}
