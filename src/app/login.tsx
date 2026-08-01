import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { clearSessionEndReason, type SessionEndReason } from '@/auth/session-store';
import { useDeviceLogin, type DeviceLoginPhase } from '@/auth/use-device-login';
import { useSession, useSessionEndReason } from '@/auth/use-session';
import { Notice, PrimaryButton, SecondaryButton, TextButton } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Majburiy chiqish sabablari.
 *
 * Har biri boshqa-boshqa harakat talab qiladi, shuning uchun umumiy
 * "sessiya tugadi" xabari yetarli emas: bloklangan odam qayta kirishga
 * urinib vaqt yo'qotardi, rolsiz odam esa administratorni kutish
 * kerakligini bilmasdi.
 */
const END_REASON_NOTICE: Record<SessionEndReason, { title: string; body: string }> = {
  revoked: {
    title: 'Sessiya tugadi',
    body: 'Xavfsizlik uchun hisobingizdan chiqarildingiz. Telegram orqali qaytadan kiring.',
  },
  blocked: {
    title: 'Hisob bloklangan',
    body: 'Hisobingiz administrator tomonidan bloklangan. Sabab bo\'yicha u bilan bog\'laning.',
  },
  'no-role': {
    title: 'Rol biriktirilmagan',
    body: 'Hisobingizga hech qanday rol biriktirilmagan. Administrator biriktirgach qaytadan kiring.',
  },
};

/**
 * Kirish ekrani.
 *
 * Butun oqim `useDeviceLogin` ichida — bu yerda faqat ko'rinish.
 *
 * Asosiy g'oya: foydalanuvchi ilovadan CHIQIB Telegram'ga o'tadi va
 * qaytadi. Shuning uchun ekran har qadamda "hozir nima qilish kerak"
 * ni aniq aytishi shart — aks holda u Telegram'da tugmani bosib,
 * ilovaga qaytib, nima bo'lganini tushunmay qolardi.
 */
export default function LoginScreen() {
  const { isSignedIn } = useSession();
  const endReason = useSessionEndReason();
  const { phase, begin, openTelegram, reset } = useDeviceLogin();

  // Sessiya paydo bo'ldi (poll CONFIRMED qaytardi). Ildizga
  // yo'naltiramiz — u yerdagi darvoza onboarding kerakmi yoki
  // to'g'ridan-to'g'ri ilovagami, o'zi hal qiladi.
  if (isSignedIn) return <Redirect href="/" />;

  const notice = endReason ? END_REASON_NOTICE[endReason] : null;

  const beginLogin = () => {
    // Xabar o'z vazifasini bajardi — foydalanuvchi harakatga o'tdi.
    // Uni ekranda qoldirish endi faqat chalg'itadi.
    clearSessionEndReason();
    void begin();
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.logo}>🛵</Text>
          <Text style={styles.title}>Qo&apos;rg&apos;on Dostavka</Text>
          <Text style={styles.subtitle}>
            Mahallangizdagi do&apos;konlardan tez yetkazib berish
          </Text>
        </View>

        <View style={styles.panel}>
          {notice && phase.kind === 'idle' ? (
            <Notice tone="wait" title={notice.title} body={notice.body} />
          ) : null}

          <PhaseView
            phase={phase}
            onBegin={beginLogin}
            onOpenTelegram={openTelegram}
            onReset={reset}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

interface PhaseViewProps {
  phase: DeviceLoginPhase;
  onBegin: () => void;
  onOpenTelegram: () => void;
  onReset: () => void;
}

function PhaseView({ phase, onBegin, onOpenTelegram, onReset }: PhaseViewProps) {
  switch (phase.kind) {
    case 'idle':
      return (
        <View style={styles.panel}>
          <PrimaryButton label="Telegram orqali kirish" onPress={onBegin} />
          <Text style={styles.hint}>
            Kirish uchun Telegram hisobingiz ishlatiladi. Parol kerak emas.
          </Text>
        </View>
      );

    case 'starting':
      return (
        <View style={styles.panel}>
          <PrimaryButton label="Telegram orqali kirish" loading onPress={onBegin} />
        </View>
      );

    case 'waiting':
      return (
        <View style={styles.panel}>
          <View style={styles.statusCard}>
            <ActivityIndicator color={Colors.brand} />
            <Text style={styles.statusTitle}>
              {phase.awaitingConfirmation
                ? 'Endi «Ha, bu men» tugmasini bosing'
                : 'Telegram’da «Start» tugmasini bosing'}
            </Text>
            <Text style={styles.statusBody}>
              {phase.awaitingConfirmation
                ? 'Bot sizga kirish so’rovini yubordi. Tasdiqlaganingizdan keyin ilova o’zi davom etadi.'
                : 'Telegram ochildi. «Start» bosgach, bot tasdiqlash so’raydi.'}
            </Text>
          </View>

          <SecondaryButton label="Telegram ochilmadimi? Qayta ochish" onPress={onOpenTelegram} />
          <TextButton label="Bekor qilish" onPress={onReset} />
        </View>
      );

    case 'rejected':
      return (
        <View style={styles.panel}>
          <Notice
            tone="stop"
            title="Kirish rad etildi"
            body="Telegram'da «Bu men emas» tanlandi. Agar bu havolani siz so'ramagan bo'lsangiz, uni yuborgan odamga ishonmang."
          />
          <PrimaryButton label="Qaytadan urinish" onPress={onBegin} />
        </View>
      );

    case 'expired':
      return (
        <View style={styles.panel}>
          <Notice
            tone="wait"
            title="Muddat tugadi"
            body="Kirish so'rovi 3 daqiqa amal qiladi. Qaytadan boshlang."
          />
          <PrimaryButton label="Qaytadan urinish" onPress={onBegin} />
        </View>
      );

    case 'error':
      return (
        <View style={styles.panel}>
          <Notice tone="stop" title="Xatolik" body={phase.message} />
          <PrimaryButton label="Qaytadan urinish" onPress={onBegin} />
        </View>
      );
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.surfaceSunken,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl,
  },
  header: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.md,
  },
  logo: {
    fontSize: 64,
  },
  title: {
    color: Colors.ink,
    fontSize: FontSize.displayLg,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    color: Colors.inkMuted,
    fontSize: FontSize.body,
    textAlign: 'center',
    maxWidth: 300,
  },
  panel: {
    gap: Spacing.md,
  },
  statusCard: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  statusTitle: {
    color: Colors.ink,
    fontSize: FontSize.title,
    fontWeight: '600',
    textAlign: 'center',
  },
  statusBody: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    textAlign: 'center',
    lineHeight: 20,
  },
  hint: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    textAlign: 'center',
    lineHeight: 18,
  },
});
