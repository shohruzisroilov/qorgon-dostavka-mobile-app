import { Redirect } from 'expo-router';

import { useNeedsOnboarding } from '@/auth/use-onboarding';
import { useSession } from '@/auth/use-session';
import { isAppRole } from '@/lib/roles';

/**
 * Kirish nuqtasi — faqat yo'naltiradi.
 *
 * Barcha darvozalar shu yerda, bir joyda va bir tartibda:
 *
 *   sessiya yo'q         → /login
 *   rol ilovaga mos emas → /unsupported-role
 *   profil to'liq emas   → /onboarding
 *   aks holda            → /home
 *
 * Tartib muhim: rol tekshiruvi onboarding'dan OLDIN turadi —
 * administratordan profil to'ldirishni so'rash ma'nosiz, u baribir
 * ilovadan foydalana olmaydi.
 *
 * Ekranlar o'zlari ham shu shartlarni tekshiradi — foydalanuvchi ular
 * ustida turganda holat o'zgarishi mumkin (masalan onboarding
 * yakunlangach yoki token bekor qilinganda).
 */
export default function Index() {
  const { profile, isSignedIn } = useSession();
  const needsOnboarding = useNeedsOnboarding();

  if (!isSignedIn || !profile) return <Redirect href="/login" />;
  if (!isAppRole(profile.role.role)) return <Redirect href="/unsupported-role" />;
  if (needsOnboarding) return <Redirect href="/onboarding" />;

  return <Redirect href="/home" />;
}
