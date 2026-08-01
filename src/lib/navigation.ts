import { router } from 'expo-router';

/**
 * Orqaga qaytish.
 *
 * `router.back()` faqat tarix bo'lsa ishlaydi. Foydalanuvchi ekranga
 * to'g'ridan-to'g'ri tushgan bo'lsa (bildirishnoma yoki deep-link
 * orqali) qaytadigan joy yo'q va tugma jim turib qolardi — shu holda
 * bosh ekranga olib boramiz.
 */
export function goBack(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}
