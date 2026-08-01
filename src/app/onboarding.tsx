import { Redirect } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, NetworkError } from '@/api/http';
import { listNeighborhoods, updateMyProfile } from '@/api/profile';
import type { NeighborhoodDto } from '@/api/types';
import { mergeProfile } from '@/auth/session-store';
import { useNeedsOnboarding } from '@/auth/use-onboarding';
import { useSession } from '@/auth/use-session';
import { Field, Notice, PickerField, PrimaryButton } from '@/components/ui';
import { formatUzPhone, isValidUzPhone, normalizeUzPhone } from '@/lib/phone';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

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

  const [neighborhoods, setNeighborhoods] = useState<NeighborhoodDto[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // ── Mahallalar ro'yxati ──────────────────────────────────────────
  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        setListError(null);
        const data = await listNeighborhoods(controller.signal);
        setNeighborhoods(data);
      } catch (error) {
        if (controller.signal.aborted) return;
        setListError(describeError(error, 'Mahallalarni yuklab bo\'lmadi'));
      } finally {
        if (!controller.signal.aborted) setListLoading(false);
      }
    })();

    return () => controller.abort();
  }, []);

  const selectedName = useMemo(
    () => neighborhoods.find((item) => item.id === neighborhoodId)?.name.trim() ?? null,
    [neighborhoods, neighborhoodId],
  );

  const nameValid = firstName.trim().length > 0;
  const phoneValid = isValidUzPhone(phone);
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
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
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
              onChangeText={(value) => {
                setPhone(formatUzPhone(value));
                setFormError(null);
              }}
            />

            {listLoading ? (
              <View style={styles.listState}>
                <ActivityIndicator color={Colors.brand} />
                <Text style={styles.listStateText}>Mahallalar yuklanmoqda…</Text>
              </View>
            ) : listError ? (
              <Notice tone="stop" title="Xatolik" body={listError} />
            ) : neighborhoods.length === 0 ? (
              <Notice
                tone="wait"
                title="Mahalla topilmadi"
                body="Hozircha mahalla qo'shilmagan. Administrator mahalla qo'shgach, qayta urinib ko'ring."
              />
            ) : (
              <PickerField
                label="Mahallangiz"
                placeholder="Mahallangizni tanlang"
                value={selectedName}
                disabled={submitting}
                onPress={() => setPickerOpen(true)}
              />
            )}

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

      <NeighborhoodPicker
        visible={pickerOpen}
        items={neighborhoods}
        selectedId={neighborhoodId}
        onClose={() => setPickerOpen(false)}
        onSelect={(id) => {
          setNeighborhoodId(id);
          setPickerOpen(false);
          setFormError(null);
        }}
      />
    </SafeAreaView>
  );
}

// ── Mahalla tanlash oynasi ─────────────────────────────────────────

function NeighborhoodPicker({
  visible,
  items,
  selectedId,
  onSelect,
  onClose,
}: {
  visible: boolean;
  items: NeighborhoodDto[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent>
      <View style={styles.modalBackdrop}>
        {/* Fon bosilsa yopiladi — Android'dagi "orqaga" bilan bir xil. */}
        <Pressable style={styles.flex} onPress={onClose} />

        <SafeAreaView edges={['bottom']} style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Mahallangizni tanlang</Text>

          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            style={styles.modalList}
            renderItem={({ item }) => {
              const selected = item.id === selectedId;

              return (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onSelect(item.id)}
                  style={({ pressed }) => [
                    styles.option,
                    selected && styles.optionSelected,
                    pressed && styles.optionPressed,
                  ]}>
                  <View style={styles.flex}>
                    <Text style={styles.optionName}>{item.name.trim()}</Text>
                    {item.region ? (
                      <Text style={styles.optionRegion}>{item.region}</Text>
                    ) : null}
                  </View>
                  {selected ? <Text style={styles.optionCheck}>✓</Text> : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </View>
    </Modal>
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
  listState: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  listStateText: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
  },

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    maxHeight: '70%',
    paddingTop: Spacing.md,
  },
  modalHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.borderStrong,
    marginBottom: Spacing.md,
  },
  modalTitle: {
    color: Colors.ink,
    fontSize: FontSize.title,
    fontWeight: '600',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  modalList: {
    paddingHorizontal: Spacing.lg,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
  },
  optionSelected: {
    backgroundColor: Colors.surfaceRaised,
  },
  optionPressed: {
    opacity: 0.7,
  },
  optionName: {
    color: Colors.ink,
    fontSize: FontSize.body,
  },
  optionRegion: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    marginTop: 2,
  },
  optionCheck: {
    color: Colors.brand,
    fontSize: FontSize.title,
    fontWeight: '700',
  },
});
