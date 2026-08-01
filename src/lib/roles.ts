import { APP_ROLES, RoleName } from '@/api/types';

/**
 * Rol nomlarining o'zbekcha ko'rinishi.
 *
 * Mini App'dagi `ROLE_LABELS` bilan bir xil bo'lishi kerak — bitta
 * foydalanuvchi ikkala ilovada o'z rolini boshqa-boshqa nom bilan
 * ko'rmasin.
 */
const ROLE_LABEL: Record<RoleName, string> = {
  [RoleName.CUSTOMER]: 'Mijoz',
  [RoleName.STORE_OWNER]: 'Do\'kon egasi',
  [RoleName.COURIER]: 'Kuryer',
  [RoleName.SUPER_ADMIN]: 'Mahalla administratori',
  [RoleName.ADMIN]: 'Administrator',
};

/**
 * Noma'lum rol kelsa uni O'ZINI qaytaramiz.
 *
 * Server yangi rol qo'shsa, ilova eski bo'lib qoladi. Bo'sh joy yoki
 * "—" o'rniga xom qiymatni ko'rsatish yordam so'raganda foydali
 * bo'ladi: foydalanuvchi nima yozilganini aytib bera oladi.
 */
export function roleLabel(role: string): string {
  return ROLE_LABEL[role as RoleName] ?? role;
}

/**
 * Bu rol native ilovada ishlay oladimi?
 *
 * ADMIN va SUPER_ADMIN uchun ilovada HECH NARSA yo'q — ular alohida
 * admin saytida ishlaydi. Ularni ichkariga qo'yib yuborish "hamma
 * ekran bo'sh" holatiga olib boradi va odam ilova buzuq deb o'ylaydi.
 * Ochiq xabar aniqroq.
 */
export function isAppRole(role: string): boolean {
  return APP_ROLES.includes(role as RoleName);
}
