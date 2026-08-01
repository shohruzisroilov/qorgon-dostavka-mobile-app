import { Redirect } from 'expo-router';

import { useNeedsOnboarding } from '@/auth/use-onboarding';
import { useSession } from '@/auth/use-session';

/**
 * Kirish nuqtasi — faqat yo'naltiradi.
 *
 * Barcha darvozalar shu yerda, bir joyda va bir tartibda:
 *
 *   sessiya yo'q        → /login
 *   profil to'liq emas  → /onboarding
 *   aks holda           → /home
 *
 * Ekranlar o'zlari ham shu shartlarni tekshiradi — foydalanuvchi ular
 * ustida turganda holat o'zgarishi mumkin (masalan onboarding
 * yakunlangach yoki token bekor qilinganda).
 */
export default function Index() {
  const { isSignedIn } = useSession();
  const needsOnboarding = useNeedsOnboarding();

  if (!isSignedIn) return <Redirect href="/login" />;
  if (needsOnboarding) return <Redirect href="/onboarding" />;

  return <Redirect href="/home" />;
}
