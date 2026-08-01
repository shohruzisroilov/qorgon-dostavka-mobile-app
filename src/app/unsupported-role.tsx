import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { signOut, useSession } from '@/auth/use-session';
import { Notice, SecondaryButton } from '@/components/ui';
import { isAppRole, roleLabel } from '@/lib/roles';
import { Colors, FontSize, Spacing } from '@/theme/tokens';

/**
 * Ilova qo'llab-quvvatlamaydigan rol uchun boshi berk ko'cha.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Administrator hisobi bilan kirish MUMKIN — login serverda rolga
 *  qarab cheklanmagan. Lekin ilovada ular uchun bironta ham ekran
 *  yo'q: buyurtma berish, do'kon boshqarish va yetkazib berish
 *  uchalasi ham boshqa rollarga tegishli.
 *
 *  Shunday bo'lsa ham ularni bo'sh dashboardga tashlab qo'yish eng
 *  yomon variant: odam ilovani buzuq deb hisoblaydi va yordam
 *  so'raydi. Sabab ochiq aytilsa, u to'g'ri joyga — admin saytiga —
 *  o'zi boradi.
 * ══════════════════════════════════════════════════════════════════════
 */
export default function UnsupportedRoleScreen() {
  const { profile, isSignedIn } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  if (!isSignedIn || !profile) return <Redirect href="/login" />;

  // Rol almashgan bo'lsa (masalan administrator uni kuryer qildi) —
  // bu ekranning ma'nosi qolmadi.
  if (isAppRole(profile.role.role)) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <Notice
          tone="wait"
          title={`«${roleLabel(profile.role.role)}» roli`}
          body="Bu ilova mijoz, do'kon egasi va kuryer uchun. Administrator vazifalari alohida saytda bajariladi."
        />

        <Text style={styles.hint}>
          Boshqa hisob bilan kirmoqchi bo&apos;lsangiz, avval shu hisobdan chiqing.
        </Text>

        <SecondaryButton
          label="Chiqish"
          disabled={signingOut}
          onPress={() => {
            setSigningOut(true);
            void signOut().finally(() => setSigningOut(false));
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.surfaceSunken,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  hint: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    textAlign: 'center',
    lineHeight: 18,
  },
});
