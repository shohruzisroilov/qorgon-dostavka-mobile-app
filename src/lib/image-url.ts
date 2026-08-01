import { API_ORIGIN } from '@/api/config';

/**
 * Serverdagi rasmning to'liq manzili.
 *
 * Server nisbiy yo'l qaytaradi (`/uploads/stores/<uuid>.jpg`) va uni
 * `Image` komponentiga shundayligicha berish mumkin emas: React
 * Native'da "joriy sahifa" degan tushuncha yo'q, ya'ni nisbiy yo'l
 * hech qayerga ulanmaydi va rasm jimgina ko'rinmay qoladi.
 */
export function resolveImageUrl(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;
  return `${API_ORIGIN}${imageUrl}`;
}
