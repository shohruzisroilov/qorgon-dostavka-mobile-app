import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoleName } from '@/api/types';
import { syncIdentity } from '@/auth/sync-identity';
import { signOut, useSession } from '@/auth/use-session';
import { ScreenHeader } from '@/components/ui';
import { formatUzPhone } from '@/lib/phone';
import { roleLabel } from '@/lib/roles';
import { tapFeedback } from '@/realtime/alert';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Profil — hisob ma'lumotlari va hisobga oid amallar.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Ekran ochilganda rol serverdan qayta so'raladi.
 *
 *  Sabab: aynan shu yerdan foydalanuvchi rolini ko'radi va taklif
 *  kodiga o'tadi. Agar administrator uni kuryer qilib tayinlagan
 *  bo'lsa, u buni BIRINCHI navbatda shu ekranda ko'rishi kerak —
 *  bu qurilmadagi eski nusxaga ishonib bo'lmaydigan yagona joy.
 * ══════════════════════════════════════════════════════════════════════
 */
export default function ProfileScreen() {
  const { profile, isSignedIn } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    void syncIdentity();
  }, []);

  if (!isSignedIn || !profile) return <Redirect href="/login" />;

  const { user, role } = profile;
  const isCustomer = role.role === RoleName.CUSTOMER;
  const isStoreOwner = role.role === RoleName.STORE_OWNER;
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
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Profil" />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.flex}>
              <Text style={styles.name}>{fullName || 'Ismsiz'}</Text>
              {user.phoneNumber ? (
                <Text style={styles.muted} selectable>
                  {formatUzPhone(user.phoneNumber)}
                </Text>
              ) : null}
              {role.neighborhoodName ? (
                <Text style={styles.muted}>{role.neighborhoodName.trim()}</Text>
              ) : null}
            </View>

            {isCustomer ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Profilni tahrirlash"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => {
                  tapFeedback();
                  router.push('/profile/edit');
                }}
                style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}>
                <Ionicons name="pencil" size={18} color={Colors.brand} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.badge}>
            <Text style={styles.badgeText}>{roleLabel(role.role)}</Text>
          </View>
        </View>

        {/*
          Buyurtmalar tarixi bu yerda YO'Q: u pastdagi panelda o'z
          tab'iga ega. Ikkala joyda bo'lsa foydalanuvchi ular boshqa-
          boshqa ro'yxat deb o'ylardi.
        */}
        {(!isCustomer || isCustomer) ? (
          <View style={styles.menu}>
            {!isCustomer ? (
              <>
                <MenuRow
                  label="Balans"
                  hint="Joriy summa va komissiya tarixi"
                  onPress={() => router.push('/balance')}
                />
                <MenuRow
                  divider
                  label={isStoreOwner ? 'Savdo statistikasi' : 'Daromadim'}
                  hint="Kunlik, oylik va yillik natija"
                  onPress={() => router.push('/earnings')}
                />
              </>
            ) : (
              <MenuRow
                label="Taklif kodi"
                hint="Do'kon egasi yoki kuryer roli uchun"
                onPress={() => router.push('/invite')}
              />
            )}
          </View>
        ) : null}

        {!isCustomer ? (
          <Text style={styles.lockedText}>
            Ism va telefoningizni administrator boshqaradi. O&apos;zgartirish kerak
            bo&apos;lsa, u bilan bog&apos;laning.
          </Text>
        ) : null}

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

function MenuRow({
  label,
  hint,
  divider,
  onPress,
}: {
  label: string;
  hint: string;
  /** Yuqoridagi qatordan ajratuvchi chiziq — birinchi qatorda kerak emas. */
  divider?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, divider && styles.rowDivider, pressed && styles.pressed]}>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowHint}>{hint}</Text>
      </View>
      <Text style={styles.rowChevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.surfaceSunken,
  },
  content: {
    padding: Spacing.xl,
    paddingTop: Spacing.md,
    gap: Spacing.lg,
    paddingBottom: 90,
  },
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.xs,
    alignItems: 'flex-start',
  },
  flex: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    width: '100%',
    gap: Spacing.md,
  },
  editButton: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(30, 136, 229, 0.12)',
    borderColor: 'rgba(30, 136, 229, 0.25)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    color: Colors.ink,
    fontSize: FontSize.title,
    fontWeight: '700',
  },
  muted: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
  },
  badge: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.surfaceRaised,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  badgeText: {
    color: Colors.brand,
    fontSize: FontSize.caption,
    fontWeight: '600',
  },
  menu: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  rowDivider: {
    borderTopColor: Colors.border,
    borderTopWidth: 1,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    color: Colors.ink,
    fontSize: FontSize.body,
  },
  rowHint: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
  },
  rowChevron: {
    color: Colors.inkFaint,
    fontSize: FontSize.title,
  },
  lockedNote: {
    padding: Spacing.lg,
  },
  lockedText: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    lineHeight: 20,
  },
  signOut: {
    marginTop: Spacing.md,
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
