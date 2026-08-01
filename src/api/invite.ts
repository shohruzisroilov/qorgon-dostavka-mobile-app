import { authedRequest } from './client';
import type { RedeemedInviteDto } from './types';

/**
 * Taklif kodi.
 *
 * Kod — mijozdan do'kon egasiga yoki kuryerga o'tishning YAGONA
 * o'z-o'ziga xizmat yo'li. Administrator kodni yaratadi va odamga
 * beradi; qolgani shu endpoint orqali.
 */

/**
 * Kodni faollashtiradi va yangi rolni qaytaradi.
 *
 * Xatolar server tomonda ANIQ yozilgan ("Kod yaroqsiz", "Bu kod
 * allaqachon ishlatilgan", "Sizda bunday rol allaqachon mavjud") —
 * ilova ularni o'zicha qayta yozmaydi, borligicha ko'rsatadi.
 * Umumlashtirilgan "xato yuz berdi" foydalanuvchini boshi berk
 * ko'chaga olib borardi.
 *
 * Kod HAR DOIM katta harfda yuboriladi: server aynan shu shaklda
 * saqlaydi va kichik harfli kod "topilmadi" bo'lib qaytardi.
 */
export async function redeemInviteCode(code: string): Promise<RedeemedInviteDto> {
  return authedRequest<RedeemedInviteDto>('/invite-codes/redeem', {
    method: 'POST',
    body: { code: code.toUpperCase() },
  });
}
