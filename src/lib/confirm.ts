import { Alert } from 'react-native';

import { tapFeedback } from '@/realtime/alert';

/**
 * Qaytarib bo'lmaydigan amaldan oldin so'raladigan tasdiq.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Mini App'da bu Telegram'ning `showConfirm` oynasi edi. Native
 *  ilovada uning ekvivalenti — OS dialogi: u tizim ko'rinishida
 *  chiqadi va foydalanuvchi uni "ilova chizgan narsa" deb emas,
 *  jiddiy savol deb qabul qiladi.
 *
 *  Faqat QAYTARIB BO'LMAYDIGAN amallar uchun. Har bosishga tasdiq
 *  so'rash foydalanuvchini "Ha" ni o'ylamay bosishga o'rgatadi va
 *  himoyaning butun ma'nosi yo'qoladi.
 * ══════════════════════════════════════════════════════════════════════
 */
export function confirm(title: string, message: string, onConfirm: () => void): void {
  tapFeedback();

  Alert.alert(title, message, [
    { text: 'Bekor qilish', style: 'cancel' },
    { text: 'Ha', onPress: onConfirm },
  ]);
}
