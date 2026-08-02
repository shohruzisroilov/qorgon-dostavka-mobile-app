import { Redirect } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, NetworkError } from '@/api/http';
import { updateMyProfile } from '@/api/profile';
import { RoleName } from '@/api/types';
import { mergeProfile } from '@/auth/session-store';
import { syncIdentity } from '@/auth/sync-identity';
import { useSession } from '@/auth/use-session';
import { NeighborhoodField } from '@/components/neighborhood-field';
import { Field, PrimaryButton, ScreenHeader } from '@/components/ui';
import { goBack } from '@/lib/navigation';
import {
  formatUzPhone,
  isValidUzPhone,
  normalizeUzPhone,
  optionalUzPhoneError,
} from '@/lib/phone';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Profilni tahrirlash — onboarding'dan keyingi o'zgartirishlar.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  KIM NIMANI O'ZGARTIRA OLADI
 *
 *  Ism, familiya va telefon — o'z hisobining maydonlari, hamma
 *  o'zgartira oladi.
 *
 *  Mahalla — FAQAT mijoz. Kuryer va do'kon egasining mahallasi
 *  administrator tomonidan qulflangan: agar ular uni o'zi almashtira
 *  olsa, boshqa mahalladagi buyurtmalarga kirish ochilib ketardi.
 *  Server ham buni ikkinchi qavat sifatida rad etadi
 *  (`user.service.ts` → `updateMyProfile`), shuning uchun bu yerda
 *  maydon umuman YUBORILMAYDI — ko'rsatiladi, xolos.
 * ══════════════════════════════════════════════════════════════════════
 */
export default function EditProfileScreen() {
  const { profile, isSignedIn } = useSession();

  const [firstName, setFirstName] = useState(profile?.user.firstName ?? '');
  const [lastName, setLastName] = useState(profile?.user.lastName ?? '');
  const [phone, setPhone] = useState(
    profile?.user.phoneNumber ? formatUzPhone(profile.user.phoneNumber) : '+998',
  );
  const [neighborhoodId, setNeighborhoodId] = useState<string | null>(
    profile?.role.neighborhoodId ?? null,
  );

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isSignedIn || !profile) return <Redirect href="/login" />;

  const isCustomer = profile.role.role === RoleName.CUSTOMER;

  // Bo'sh maydon uchun xato ko'rsatilmaydi — izohi `lib/phone.ts` da.
  const phoneError = optionalUzPhoneError(phone);

  const canSubmit =
    firstName.trim().length > 0 &&
    isValidUzPhone(phone) &&
    (!isCustomer || neighborhoodId !== null) &&
    !submitting;

  const submit = async () => {
    if (!canSubmit) return;

    setFormError(null);
    setSubmitting(true);

    try {
      const updated = await updateMyProfile({
        firstName: firstName.trim(),
        // Bo'sh familiya — ataylab `null`, "familiyani o'chirdim" degani.
        lastName: lastName.trim() || null,
        phoneNumber: normalizeUzPhone(phone),
        ...(isCustomer && neighborhoodId ? { neighborhoodId } : {}),
      });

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

      // Telefon o'zgargan bo'lsa server `claimByPhone` ni ishga
      // tushiradi va rol almashishi mumkin — onboarding'dagi bilan
      // bir xil sabab (`onboarding.tsx` izohiga qarang).
      await syncIdentity();

      goBack();
    } catch (error) {
      setFormError(
        error instanceof NetworkError || error instanceof ApiError
          ? error.message
          : 'Saqlab bo\'lmadi',
      );
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="Profilni tahrirlash" onBack={goBack} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
              label="Familiyangiz"
              placeholder="Familiya (ixtiyoriy)"
              value={lastName}
              maxLength={128}
              editable={!submitting}
              autoCapitalize="words"
              onChangeText={(value) => {
                setLastName(value);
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

            {isCustomer ? (
              <NeighborhoodField
                value={neighborhoodId}
                disabled={submitting}
                onChange={(id) => {
                  setNeighborhoodId(id);
                  setFormError(null);
                }}
              />
            ) : (
              <View style={styles.locked}>
                <Text style={styles.lockedLabel}>Mahallangiz</Text>
                <Text style={styles.lockedValue}>
                  {profile.role.neighborhoodName?.trim() ?? '—'}
                </Text>
                <Text style={styles.lockedHint}>Administrator belgilaydi</Text>
              </View>
            )}

            {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          </View>

          <PrimaryButton
            label="Saqlash"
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
  locked: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  lockedLabel: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    fontWeight: '500',
  },
  lockedValue: {
    color: Colors.ink,
    fontSize: FontSize.body,
  },
  lockedHint: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
  },
});
