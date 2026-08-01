import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Foydalanuvchi';
  const initial = (user.firstName?.[0] || 'U').toUpperCase();

  const handleSignOut = () => {
    tapFeedback();
    Alert.alert(
      'Hisobdan chiqish',
      'Haqiqatan ham hisobingizdan chiqmoqchimisiz?',
      [
        { text: 'Yo‘q', style: 'cancel' },
        {
          text: 'Chiqish',
          style: 'destructive',
          onPress: async () => {
            setSigningOut(true);
            try {
              await signOut();
            } finally {
              setSigningOut(false);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Profil" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* ── Profil kartasi ───────────────────────────────────── */}
        <View style={styles.card}>
          <View style={styles.avatarRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarInitial}>{initial}</Text>
            </View>

            <View style={styles.avatarInfo}>
              <Text style={styles.name} numberOfLines={1}>
                {fullName}
              </Text>
              {role.neighborhoodName ? (
                <View style={styles.locationPill}>
                  <Ionicons name="location-sharp" size={12} color={Colors.brand} />
                  <Text style={styles.locationText}>{role.neighborhoodName.trim()}</Text>
                </View>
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
                <Ionicons name="pencil" size={16} color={Colors.brand} />
              </Pressable>
            ) : null}
          </View>

          {/* Telefon va Rol badges */}
          <View style={styles.detailsRow}>
            {user.phoneNumber ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                onPress={() => {
                  tapFeedback();
                  void Linking.openURL(`tel:${user.phoneNumber}`).catch(() => undefined);
                }}
                style={({ pressed }) => [styles.phoneButton, pressed && styles.pressed]}>
                <Text style={styles.phoneButtonText} selectable>
                  📞 {formatUzPhone(user.phoneNumber)}
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>{roleLabel(role.role)}</Text>
            </View>
          </View>
        </View>

        {/* ── Menyular ────────────────────────────────────────── */}
        <View style={styles.menu}>
          {!isCustomer ? (
            <>
              <MenuRow
                icon="wallet-outline"
                label="Balans"
                hint="Joriy summa va komissiya tarixi"
                onPress={() => router.push('/balance')}
              />
              <MenuRow
                divider
                icon="stats-chart-outline"
                label={isStoreOwner ? 'Savdo statistikasi' : 'Daromadim'}
                hint="Kunlik, oylik va yillik natija"
                onPress={() => router.push('/earnings')}
              />
            </>
          ) : (
            <MenuRow
              icon="key-outline"
              label="Taklif kodi"
              hint="Do'kon egasi yoki kuryer roli uchun"
              onPress={() => router.push('/invite')}
            />
          )}
        </View>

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
            <>
              <Ionicons name="log-out-outline" size={20} color={Colors.stop} />
              <Text style={styles.signOutText}>Hisobdan chiqish</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
function MenuRow({
  icon,
  label,
  hint,
  divider,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint: string;
  divider?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [styles.row, divider && styles.rowDivider, pressed && styles.pressed]}>
      <View style={styles.menuIconWrap}>
        <Ionicons name={icon} size={20} color={Colors.brand} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowHint}>{hint}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Colors.inkFaint} />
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
    gap: Spacing.md,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(30, 136, 229, 0.15)',
    borderColor: 'rgba(30, 136, 229, 0.3)',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: Colors.brand,
    fontSize: 22,
    fontWeight: '700',
  },
  avatarInfo: {
    flex: 1,
    gap: 3,
  },
  name: {
    color: Colors.ink,
    fontSize: FontSize.title,
    fontWeight: '700',
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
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
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
    borderTopColor: Colors.border,
    borderTopWidth: 1,
  },
  phoneButton: {
    backgroundColor: 'rgba(30, 136, 229, 0.12)',
    borderColor: 'rgba(30, 136, 229, 0.3)',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  phoneButtonText: {
    color: Colors.brand,
    fontSize: 15,
    fontWeight: '700',
  },
  roleBadge: {
    backgroundColor: Colors.surfaceRaised,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  roleBadgeText: {
    color: Colors.ink,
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
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(30, 136, 229, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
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
    fontWeight: '600',
  },
  rowHint: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
  },
  lockedText: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
  },
  signOut: {
    marginTop: Spacing.sm,
    height: 48,
    borderRadius: Radius.lg,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  signOutText: {
    color: Colors.stop,
    fontSize: FontSize.body,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
});
