import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { playAlert } from './alert';

/** Ovoz fayli ~1 soniya — orasini qoldiramiz, aks holda u o'zini bosardi. */
const REPEAT_MS = 4_500;

/**
 * Javobsiz buyurtma bor ekan, ovozni TAKRORLAB chaladi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  NEGA HODISAGA EMAS, RO'YXAT HOLATIGA BOG'LANGAN
 *
 *  "Yangi buyurtma keldi" hodisasi FAQAT BIR MARTA keladi. O'sha payt
 *  soket uzilgan yoki ilova fonda bo'lsa, ovoz umuman chiqmay
 *  qolardi — va do'konchi buyurtmani muddati tugagach ko'rardi.
 *
 *  Bu hook esa SONNI kuzatadi: javobsiz buyurtmalar soni 0 dan katta
 *  ekan davom etadi, foydalanuvchi qabul yoki rad etib ro'yxat
 *  bo'shagach o'zi to'xtaydi. Ilova qayta ochilsa ham, javobsiz
 *  buyurtma qolgan bo'lsa ovoz baribir boshlanadi.
 *
 *  Ya'ni ovoz "xabar keldi" degani emas — "hali javob berilmagan"
 *  degani. Bu ancha ishonchli signal.
 * ══════════════════════════════════════════════════════════════════════
 *
 *  Fonda ovoz chalinmaydi: OS baribir uni to'xtatadi va batareya
 *  bekorga sarflanardi. Ilova ochilishi bilan sikl qaytadan boshlanadi.
 */
export function useAlertLoop(pendingCount: number): void {
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Sonni ref'da ham saqlaymiz: `AppState` tinglovchisi bir marta
  // o'rnatiladi va uning ichidagi qiymat eskirib qolmasligi kerak.
  const pendingRef = useRef(pendingCount);
  pendingRef.current = pendingCount;

  useEffect(() => {
    const stop = () => {
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };

    const start = () => {
      if (timerRef.current !== null || pendingRef.current === 0) return;

      playAlert('new-order');
      timerRef.current = setInterval(() => playAlert('new-order'), REPEAT_MS);
    };

    if (pendingCount > 0 && AppState.currentState === 'active') start();
    else stop();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') start();
      else stop();
    });

    return () => {
      subscription.remove();
      stop();
    };
  }, [pendingCount]);
}
