import { Redirect } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, NetworkError } from '@/api/http';
import { updateMyProfile } from '@/api/profile';
import { mergeProfile } from '@/auth/session-store';
import { syncIdentity } from '@/auth/sync-identity';
import { useNeedsOnboarding } from '@/auth/use-onboarding';
import { useSession } from '@/auth/use-session';
import { NeighborhoodField } from '@/components/neighborhood-field';
import { Field, PrimaryButton } from '@/components/ui';
import {
  formatUzPhone,
  isValidUzPhone,
  normalizeUzPhone,
  optionalUzPhoneError,
} from '@/lib/phone';
import { Colors, FontSize, Spacing } from '@/theme/tokens';

/**
 * Mijoz onboarding'i — ism, telefon, mahalla.
 *
 * Nega bu ekran kerakligi `use-onboarding.ts` izohida. Bu yerda —
 * shakl va yuborish.
 */
export default function OnboardingScreen() {
  const { profile, isSignedIn } = useSession();
  const needsOnboarding = useNeedsOnboarding();

  const [firstName, setFirstName] = useState(profile?.user.firstName ?? '');
  const [phone, setPhone] = useState(
    profile?.user.phoneNumber ? formatUzPhone(profile.user.phoneNumber) : '+998',
  );
  const [neighborhoodId, setNeighborhoodId] = useState<string | null>(
    profile?.role.neighborhoodId ?? null,
  );

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const nameValid = firstName.trim().length > 0;
  const phoneValid = isValidUzPhone(phone);
  // Maydon `+998` bilan ochiladi — bo'sh holatda xato ko'rsatilmaydi.
  const phoneError = optionalUzPhoneError(phone);
  const canSubmit = nameValid && phoneValid && neighborhoodId !== null && !submitting;

  // Sessiya yo'qolsa (masalan token bekor qilinsa) — login ekraniga.
  if (!isSignedIn || !profile) return <Redirect href="/login" />;

  // Profil to'ldirilgach bu ekran o'z-o'zidan yopiladi: `mergeProfile`
  // sessiyani yangilaydi va `needsOnboarding` false bo'ladi.
  if (!needsOnboarding) return <Redirect href="/home" />;

  const submit = async () => {
    if (!canSubmit) return;

    setFormError(null);
    setSubmitting(true);

    try {
      const updated = await updateMyProfile({
        firstName: firstName.trim(),
        phoneNumber: normalizeUzPhone(phone),
        neighborhoodId: neighborhoodId!,
      });

      // Server javobidan foydalanamiz, o'z qiymatlarimizdan emas: u
      // telefonni normallashtiradi va `neighborhoodName` ni qo'shadi.
      await mergeProfile({
        user: {
          firstName: updated.firstName,
          lastName: updated.lastName,
          phoneNumber: updated.phoneNumber,
        },
        role: {
          neighborhoodId: updated.neighborhoodId,
          neighborhoodName: updated.neighborhoodName,
        },
      });

      // ROL SHU YERDA ALMASHGAN BO'LISHI MUMKIN.
      //
      // Server telefon saqlangach `claimByPhone` ni chaqiradi: agar
      // administrator o'sha raqamga oldindan kuryer yoki do'kon
      // biriktirib qo'ygan bo'lsa, mijoz roli o'shanga ALMASHADI.
      // Bu javobda ko'rinmaydi (`/users/me` rolni qaytarmaydi),
      // shuning uchun uni alohida so'raymiz — aks holda haqiqiy
      // kuryer mijoz interfeysida qolib ketardi.
      await syncIdentity();

      // Yo'naltirish yuqoridagi `needsOnboarding` tekshiruvi orqali
      // o'zi bajariladi.
    } catch (error) {
      setFormError(describeError(error, 'Saqlab bo\'lmadi'));
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>
            Xush kelibsiz{firstName.trim() ? `, ${firstName.trim()}` : ''}!
          </Text>
          <Text style={styles.subtitle}>
            Buyurtma berishdan oldin bir necha ma&apos;lumot kerak. Do&apos;konlar
            mahallangiz bo&apos;yicha ko&apos;rsatiladi.
          </Text>

          <View style={styles.form}>
            <Field
              label="Ismingiz"
              placeholder="Ism"
              value={firstName}
              maxLength={128}
              editable={!submitting}
              autoCapitalize="words"
              onChangeText={(value) => {
                setFirstName(value);
                setFormError(null);
              }}
            />

            <Field
              label="Telefon raqamingiz"
              placeholder="+998 (90) 123-45-67"
              value={phone}
              keyboardType="phone-pad"
              editable={!submitting}
              hint="+998 bilan boshlanadi"
              error={phoneError ?? undefined}
              onChangeText={(value) => {
                setPhone(formatUzPhone(value));
                setFormError(null);
              }}
            />

            <NeighborhoodField
              value={neighborhoodId}
              disabled={submitting}
              onChange={(id) => {
                setNeighborhoodId(id);
                setFormError(null);
              }}
            />

            {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          </View>

          <PrimaryButton
            label="Davom etish"
            loading={submitting}
            disabled={!canSubmit}
            onPress={submit}
            style={styles.submit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function describeError(error: unknown, fallback: string): string {
  if (error instanceof NetworkError || error instanceof ApiError) return error.message;
  return fallback;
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
    gap: Spacing.lg,
  },
  title: {
    color: Colors.ink,
    fontSize: FontSize.displayMd,
    fontWeight: '700',
  },
  subtitle: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    lineHeight: 20,
  },
  form: {
    gap: Spacing.lg,
  },
  formError: {
    color: Colors.stop,
    fontSize: FontSize.label,
  },
  submit: {
    marginTop: Spacing.md,
  },
});
