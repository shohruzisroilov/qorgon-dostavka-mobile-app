import { useSyncExternalStore } from 'react';

import { logout } from '@/api/auth';
import { clearSession, getProfile, isHydrated, subscribe, type SessionProfile } from './session-store';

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
    await logout(allDevices);
  } catch {
    // Ataylab yutamiz — pastdagi tozalash baribir bajariladi.
  } finally {
    await clearSession();
  }
}
