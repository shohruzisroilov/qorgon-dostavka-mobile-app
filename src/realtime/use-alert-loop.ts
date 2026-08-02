import { useEffect } from 'react';
import { AppState } from 'react-native';

import { startRinging, stopRinging } from './alert';

/**
 * Javobsiz buyurtma bor ekan, telefon UZLUKSIZ jiringlaydi.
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
 *  bekorga sarflanardi. O'sha holatni tizim bildirishnomasi qoplaydi —
 *  u 30 soniyalik ovoz bilan chiqadi (`orders` kanali). Ilova ochilishi
 *  bilan jiringlash shu yerdan davom etadi.
 */
export function useAlertLoop(pendingCount: number): void {
  useEffect(() => {
    const ringing = pendingCount > 0;

    const sync = (appActive: boolean) => {
      if (ringing && appActive) startRinging();
      else stopRinging();
    };

    sync(AppState.currentState === 'active');

    const subscription = AppState.addEventListener('change', (state) => {
      sync(state === 'active');
    });

    return () => {
      subscription.remove();
      stopRinging();
    };
  }, [pendingCount]);
}
