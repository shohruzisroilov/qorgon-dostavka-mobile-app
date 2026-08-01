import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, NetworkError } from '@/api/http';
import { redeemInviteCode } from '@/api/invite';
import { INVITE_CODE_LENGTH, RoleName } from '@/api/types';
import { syncIdentity } from '@/auth/sync-identity';
import { useSession } from '@/auth/use-session';
import { Field, Notice, PrimaryButton, ScreenHeader } from '@/components/ui';
import { goBack } from '@/lib/navigation';
import { roleLabel } from '@/lib/roles';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Taklif kodini faollashtirish.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Bu ekran — mijozdan do'kon egasiga yoki kuryerga o'tishning yagona
 *  yo'li. Administrator 8 belgili kod yaratadi va odamga beradi.
 *
 *  Xato matnlari ATAYLAB serverdan olinadi va o'zgartirilmaydi.
 *  "Xato yuz berdi" foydalanuvchini boshi berk ko'chaga olib boradi:
 *  u kodni qayta yozadi, yana xato oladi va administratorga qo'ng'iroq
 *  qiladi. "Bu kod allaqachon ishlatilgan" esa nima qilishni o'zi
 *  aytadi.
 * ══════════════════════════════════════════════════════════════════════
 */
export default function InviteScreen() {
  const { profile, isSignedIn } = useSession();

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isSignedIn || !profile) return <Redirect href="/login" />;

  const isCustomer = profile.role.role === RoleName.CUSTOMER;
  const complete = code.length === INVITE_CODE_LENGTH;

  const submit = async () => {
    if (!complete || submitting) return;

    setError(null);
    setSubmitting(true);

    try {
      await redeemInviteCode(code);

      // Kod rolni ALMASHTIRDI — endi ruxsatlar ham boshqa. Ikkalasini
      // `/auth/me` dan qayta o'qiymiz: `redeem` javobi rolni beradi,
      // lekin ruxsatlar ro'yxatini bermaydi.
      await syncIdentity();

      // `replace` — orqaga qaytib bu ekranga tushmasin: kod
      // ishlatilgan, ikkinchi marta yuborishning ma'nosi yo'q.
      router.replace('/home');
    } catch (err) {
      setError(
        err instanceof NetworkError || err instanceof ApiError
          ? err.message
          : 'Kodni faollashtirib bo\'lmadi. Qaytadan urinib ko\'ring.',
      );
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="Taklif kodi" onBack={goBack} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {isCustomer ? (
            <>
              <View style={styles.info}>
                <Text style={styles.infoText}>
                  Administrator sizga {INVITE_CODE_LENGTH} belgili kod bergan bo&apos;lishi
                  kerak. Kodni kiritsangiz, do&apos;kon egasi yoki kuryer roli hisobingizga
                  biriktiriladi.
                </Text>
              </View>

              <Field
                label="Kod"
                placeholder="ABC23456"
                value={code}
                error={error ?? undefined}
                maxLength={INVITE_CODE_LENGTH}
                autoCapitalize="characters"
                editable={!submitting}
                // Kod har doim katta harfda saqlanadi — foydalanuvchi
                // kichik harfda yozsa ham ishlashi kerak, bu uning
                // xatosi emas.
                onChangeText={(value) => {
                  setCode(value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                  setError(null);
                }}
                style={styles.codeInput}
              />

              <PrimaryButton
                label="Faollashtirish"
                loading={submitting}
                disabled={!complete}
                onPress={submit}
              />
            </>
          ) : (
            // Kodni faqat mijoz ishlata oladi (`INVITE_REDEEM` ruxsati
            // faqat unda). Boshqa rolda shaklni ko'rsatish yolg'on
            // va'da bo'lardi: yuborilgan har qanday kod 403 qaytaradi.
            <Notice
              tone="neutral"
              title={`Sizda «${roleLabel(profile.role.role)}» roli bor`}
              body="Taklif kodi faqat mijoz hisobiga rol biriktirish uchun. Rolni o'zgartirish kerak bo'lsa, administrator bilan bog'laning."
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: Colors.surfaceSunken,
  },
  content: {
    padding: Spacing.xl,
    paddingTop: Spacing.md,
    gap: Spacing.lg,
  },
  info: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  infoText: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    lineHeight: 20,
  },
  codeInput: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 4,
    textAlign: 'center',
  },
});
