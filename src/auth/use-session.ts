import { useSyncExternalStore } from 'react';

import { logout } from '@/api/auth';
import { unregisterExpoPushToken } from '@/realtime/notifications';
import {
  clearSession,
  getProfile,
  getSessionEndReason,
  isHydrated,
  subscribe,
  type SessionEndReason,
  type SessionProfile,
} from './session-store';

/**
 * Sessiyani React'ga bog'laydi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  NEGA CONTEXT PROVIDER YO'Q
 *
 *  Sessiya React'dan TASHQARIDA yashaydi (`session-store.ts` izohiga
 *  qarang) — `useSyncExternalStore` aynan shu holat uchun. U tashqi
 *  store'ga obuna bo'ladi va o'zgarganda komponentni qayta chizadi.
 *
 *  Provider qo'shish faqat yana bir qatlam qo'shardi va hech narsa
 *  bermasdi: store baribir global, uni "ta'minlash" shart emas.
 * ══════════════════════════════════════════════════════════════════════
 */

export interface SessionState {
  profile: SessionProfile | null;
  isSignedIn: boolean;
  /** `true` — saqlangan sessiya hali o'qilmoqda. Splash ko'rsatiladi. */
  isLoading: boolean;
}

export function useSession(): SessionState {
  const profile = useSyncExternalStore(subscribe, getProfile, getProfile);
  const hydrated = useSyncExternalStore(subscribe, isHydrated, isHydrated);

  return {
    profile,
    isSignedIn: profile !== null,
    isLoading: !hydrated,
  };
}

/**
 * Sessiya majburan tugagan bo'lsa — sababi, aks holda `null`.
 *
 * Faqat login ekraniga kerak: u shu asosda "nega bu yerdaman?" degan
 * savolga javob beradi.
 */
export function useSessionEndReason(): SessionEndReason | null {
  return useSyncExternalStore(subscribe, getSessionEndReason, getSessionEndReason);
}

/**
 * Chiqish.
 *
 * Serverga xabar berish MAJBURIY EMAS: agar u yetib bormasa ham lokal
 * tokenlar o'chiriladi va foydalanuvchi chiqadi. Aks holda internetsiz
 * odam ilovadan umuman chiqa olmasdi — bu esa chiqishning butun
 * maqsadiga zid (masalan telefonni birovga bermoqchi).
 *
 * Server tomondagi refresh token o'z muddati bilan o'ladi.
 */
export async function signOut(allDevices = false): Promise<void> {
  try {
    // Push token BIRINCHI uziladi — u hali amal qiladigan sessiya bilan
    // yuboriladi. Aks holda chiqib ketgan hisob shu telefonga xabar
    // yuborishda davom etardi.
    await unregisterExpoPushToken();
    await logout(allDevices);
  } catch {
    // Ataylab yutamiz — pastdagi tozalash baribir bajariladi.
  } finally {
    await clearSession();
  }
}
