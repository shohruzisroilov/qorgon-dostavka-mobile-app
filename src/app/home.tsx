import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoleName } from '@/api/types';
import { useNeedsOnboarding } from '@/auth/use-onboarding';
import { signOut, useSession } from '@/auth/use-session';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * VAQTINCHALIK EKRAN.
 *
 * Hozircha faqat sessiya to'g'ri o'rnatilganini ko'rsatadi — rol,
 * mahalla va ruxsatlar backend'dan qanday kelgan bo'lsa, shundayligicha.
 * Rol dashboardlari (mijoz / do'kon / kuryer) keyingi bosqichda shu
 * ekran o'rniga keladi.
 */

const ROLE_LABEL: Record<RoleName, string> = {
  [RoleName.CUSTOMER]: 'Mijoz',
  [RoleName.STORE_OWNER]: 'Do\'kon egasi',
  [RoleName.COURIER]: 'Kuryer',
  [RoleName.ADMIN]: 'Administrator',
  [RoleName.SUPER_ADMIN]: 'Bosh administrator',
};

export default function HomeScreen() {
  const { profile, isSignedIn } = useSession();
  const needsOnboarding = useNeedsOnboarding();
  const [signingOut, setSigningOut] = useState(false);

  if (!isSignedIn || !profile) return <Redirect href="/login" />;

  // Mahallasiz mijoz uchun bu ekranning ma'nosi yo'q — do'konlar
  // ro'yxati baribir 403 qaytaradi.
  if (needsOnboarding) return <Redirect href="/onboarding" />;

  const { user, role, permissions } = profile;
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ');

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      // Muvaffaqiyatli chiqishda bu komponent allaqachon almashtirilgan
      // bo'ladi; xato bo'lsa tugma yana bosiladigan holatga qaytadi.
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.greeting}>Assalomu alaykum,</Text>
        <Text style={styles.name}>{fullName}</Text>

        <View style={styles.card}>
          <Row label="Rol" value={ROLE_LABEL[role.role] ?? role.role} />
          {role.neighborhoodName ? (
            <Row label="Mahalla" value={role.neighborhoodName.trim()} />
          ) : null}
          {user.telegramUsername ? (
            <Row label="Telegram" value={`@${user.telegramUsername}`} />
          ) : null}
          {user.phoneNumber ? <Row label="Telefon" value={user.phoneNumber} /> : null}
        </View>

        <Text style={styles.sectionTitle}>Ruxsatlar ({permissions.length})</Text>
        <View style={styles.card}>
          {permissions.map((permission) => (
            <Text key={permission} style={styles.permission}>
              {permission}
            </Text>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          disabled={signingOut}
          onPress={handleSignOut}
          style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}>
          {signingOut ? (
            <ActivityIndicator color={Colors.stop} />
          ) : (
            <Text style={styles.signOutText}>Chiqish</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.surfaceSunken,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  greeting: {
    color: Colors.inkMuted,
    fontSize: FontSize.body,
  },
  name: {
    color: Colors.ink,
    fontSize: FontSize.displayMd,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionTitle: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    fontWeight: '600',
    marginTop: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
  },
  rowLabel: {
    color: Colors.inkFaint,
    fontSize: FontSize.label,
  },
  rowValue: {
    color: Colors.ink,
    fontSize: FontSize.label,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
  },
  permission: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    fontFamily: 'monospace',
  },
  signOut: {
    marginTop: Spacing.xl,
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.stop,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: {
    color: Colors.stop,
    fontSize: FontSize.body,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.75,
  },
});
