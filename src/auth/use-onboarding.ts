import { RoleName } from '@/api/types';
import { useSession } from './use-session';

/**
 * Onboarding kerakmi?
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Yangi mijoz MAHALLASIZ va TELEFONSIZ yaratiladi — Telegram bu
 *  ma'lumotlarni bermaydi. Do'konlar esa mahalla bo'yicha
 *  ko'rsatiladi, ya'ni mahalla tanlanmaguncha bosh ekran serverdan
 *  403 oladi.
 *
 *  Shuning uchun profil to'ldirilmaguncha boshqa hamma narsa yopiladi.
 *
 *  FAQAT MIJOZ uchun: do'kon egasi va kuryerning mahallasi ularni
 *  tayinlash paytida administrator tomonidan o'rnatiladi.
 * ══════════════════════════════════════════════════════════════════════
 *
 * Qo'shimcha so'rov kerak emas — `phoneNumber` va `neighborhoodId`
 * sessiyada allaqachon bor. Server ham aynan shu ikkisidan
 * `isProfileComplete` ni hisoblaydi.
 */
export function useNeedsOnboarding(): boolean {
  const { profile } = useSession();

  if (!profile) return false;
  if (profile.role.role !== RoleName.CUSTOMER) return false;

  return !profile.user.phoneNumber || !profile.role.neighborhoodId;
}
