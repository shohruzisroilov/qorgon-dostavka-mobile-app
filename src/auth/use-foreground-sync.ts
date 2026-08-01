import { useEffect } from 'react';
import { AppState } from 'react-native';

import { syncIdentity } from './sync-identity';

/**
 * Ilova fondan qaytganda rolni tekshiradi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Mini App — brauzer sahifasi: har ochilganda noldan yuklanadi va
 *  rolni baribir qaytadan oladi. Native ilova esa kunlab fonda turadi
 *  va qaytganda o'sha eski holatni ko'rsatadi.
 *
 *  Shu oraliqda administrator foydalanuvchini kuryer qilib tayinlagan
 *  bo'lishi mumkin. Uni ilovani o'chirib-yoqishga majburlash o'rniga,
 *  qaytishning o'zini signal deb qabul qilamiz.
 * ══════════════════════════════════════════════════════════════════════
 *
 * Sessiyasiz holatda `syncIdentity` darhol qaytadi, shuning uchun bu
 * yerda qo'shimcha shart kerak emas — login ekranida ham zararsiz.
 */
export function useForegroundSync(): void {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncIdentity();
    });

    return () => subscription.remove();
  }, []);
}
