import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, type ReactNode } from 'react';

import { getAccessToken } from '@/auth/session-store';
import { useSession } from '@/auth/use-session';
import { useLiveUpdates, type LiveUpdates } from './use-live-updates';

/**
 * Real-time ulanish — BUTUN ILOVA UCHUN BITTA.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  NEGA KONTEKST, HOOK EMAS
 *
 *  Avval ulanish ma'lumot hook'i ichida edi. Uni ikkita ekran
 *  chaqirgani zahoti IKKITA soket ochilardi: har hodisa ikki marta
 *  kelib, ovoz ikki marta chalinardi va server bitta foydalanuvchiga
 *  ikki barobar ish qilardi.
 *
 *  Soket — ilovaning butun umri davomida yashaydigan yagona resurs,
 *  shuning uchun u ildizda o'rnatiladi va ekranlar unga QARAB turadi.
 * ══════════════════════════════════════════════════════════════════════
 */

const RealtimeContext = createContext<LiveUpdates | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { profile } = useSession();
  const queryClient = useQueryClient();

  /**
   * Hodisa kelganda keshni eskirgan deb belgilaymiz.
   *
   * `invalidateQueries` FAQAT ekranda ko'rinib turgan so'rovlarni
   * qayta yuklaydi — ya'ni foydalanuvchi qaysi ekranda bo'lsa, o'sha
   * yangilanadi. Qolganlari keyingi ochilishda yangilanadi.
   */
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['app'] });
    void queryClient.invalidateQueries({ queryKey: ['order-detail'] });
  }, [queryClient]);

  const live = useLiveUpdates({
    // Sessiyasiz ulanmaymiz: server baribir 4001 bilan yopadi va
    // client cheksiz qayta urinishga tushib qolardi.
    accessToken: profile ? getAccessToken() : null,
    role: profile?.role.role,
    onRefresh: refresh,
  });

  return <RealtimeContext.Provider value={live}>{children}</RealtimeContext.Provider>;
}

/**
 * Jonli holat: ulanish, bildirishnoma, taymerlar.
 *
 * Provider'siz chaqirilsa — bu dasturchi xatosi, ish vaqtidagi holat
 * emas. Shuning uchun jimgina `null` qaytarish o'rniga xato otamiz:
 * aks holda bildirishnomalar sababsiz "ishlamay qo'yardi".
 */
export function useLive(): LiveUpdates {
  const value = useContext(RealtimeContext);

  if (!value) {
    throw new Error('useLive faqat <RealtimeProvider> ichida ishlatiladi');
  }

  return value;
}
