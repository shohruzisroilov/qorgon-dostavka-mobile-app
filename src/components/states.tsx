import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { RealtimeStatus } from '@/realtime/use-realtime';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';
import { SecondaryButton } from './ui';

/**
 * Ekran holatlari: yuklanmoqda, bo'sh, xato, ulanish.
 *
 * Har ekranda takrorlanadigan uchta holat. Ular bir joyda bo'lmasa,
 * bittasi vaqt o'tib boshqacha ko'rinishga ega bo'lib qoladi va
 * ilova g'alati taassurot qoldiradi.
 */

export function LoadingState({ label = 'Yuklanmoqda…' }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={Colors.brand} />
      <Text style={styles.mutedText}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: string;
  title: string;
  description?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.center}>
      {icon ? <Text style={styles.icon}>{icon}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {action ? (
        <View style={styles.actionWrap}>
          <SecondaryButton label={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}

export function ErrorState({
  title = 'Xatolik',
  description,
  onRetry,
}: {
  title?: string;
  description?: string | null;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.center}>
      <Text style={styles.icon}>⚠️</Text>
      <Text style={[styles.title, { color: Colors.stop }]}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {onRetry ? (
        <View style={styles.actionWrap}>
          <SecondaryButton label="Qayta urinish" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Amal xatosi — kichik banner.
 *
 * Butun ekranni almashtirmaydi: qolgan ma'lumot to'g'ri va u bilan
 * ishlash mumkin. Faqat oxirgi urinish muvaffaqiyatsiz bo'ldi.
 */
export function ActionErrorBanner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Xato xabarini yopish"
      onPress={onDismiss}
      style={({ pressed }) => [styles.errorBanner, pressed && styles.pressed]}>
      <Text style={styles.errorBannerText}>{message}</Text>
      <Text style={styles.errorBannerClose}>✕</Text>
    </Pressable>
  );
}

/**
 * Real-time ulanish holati.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  `connecting` da HECH NARSA ko'rsatilmaydi.
 *
 *  Ulanish har fonga chiqib-kirganda qayta tiklanadi va bu bir necha
 *  yuz millisekund davom etadi. O'sha paytda sariq banner chaqnab
 *  turishi ilovani ishonchsiz qilib ko'rsatardi — aslida hammasi
 *  joyida edi.
 * ══════════════════════════════════════════════════════════════════════
 */
export function ConnectionBanner({ status }: { status: RealtimeStatus }) {
  if (status === 'connected' || status === 'connecting') return null;

  const unauthorized = status === 'unauthorized';

  return (
    <View style={[styles.connection, unauthorized && styles.connectionStop]}>
      <Text style={styles.connectionText}>
        {unauthorized
          ? 'Jonli yangilanishlar to‘xtatildi. Hisobingizni tekshiring.'
          : 'Jonli aloqa uzildi — qayta ulanmoqda…'}
      </Text>
    </View>
  );
}

/**
 * Jonli bildirishnoma.
 *
 * Ekran tepasida turadi va bosilganda yopiladi. O'zi yo'qolmaydi:
 * "yangi buyurtma keldi" xabarini foydalanuvchi ko'rmay qolsa,
 * bildirishnomaning ma'nosi qolmaydi.
 */
export function LiveBanner({
  message,
  sub,
  urgent,
  onDismiss,
}: {
  message: string;
  sub: string;
  urgent: boolean;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss();
    }, 4000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Bildirishnomani yopish"
      onPress={onDismiss}
      style={({ pressed }) => [
        styles.liveBanner,
        urgent && styles.liveBannerUrgent,
        pressed && styles.pressed,
      ]}>
      <View style={styles.flex}>
        <Text style={styles.liveMessage}>{message}</Text>
        <Text style={styles.liveSub}>{sub}</Text>
      </View>
      <Text style={styles.errorBannerClose}>✕</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
  },
  icon: {
    fontSize: 40,
  },
  title: {
    color: Colors.ink,
    fontSize: FontSize.title,
    fontWeight: '600',
    textAlign: 'center',
  },
  description: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    textAlign: 'center',
    lineHeight: 20,
  },
  mutedText: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
  },
  actionWrap: {
    marginTop: Spacing.md,
    alignSelf: 'stretch',
  },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: Colors.stop,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  errorBannerText: {
    color: Colors.stop,
    fontSize: FontSize.label,
    flex: 1,
    lineHeight: 20,
  },
  errorBannerClose: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
  },

  connection: {
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    borderColor: Colors.wait,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.sm,
  },
  connectionStop: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: Colors.stop,
  },
  connectionText: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    textAlign: 'center',
  },

  liveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceRaised,
    borderColor: Colors.brand,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  liveBannerUrgent: {
    borderColor: Colors.wait,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
  },
  liveMessage: {
    color: Colors.ink,
    fontSize: FontSize.label,
    fontWeight: '600',
  },
  liveSub: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    marginTop: 2,
    lineHeight: 18,
  },

  pressed: {
    opacity: 0.75,
  },
});
