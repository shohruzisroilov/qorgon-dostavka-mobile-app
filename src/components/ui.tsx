import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { tapFeedback } from '@/realtime/alert';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Umumiy UI qismlari.
 *
 * Ekranlar orasida takrorlanadigan tugma va maydonlar shu yerda.
 * Ilgari ular `login.tsx` ichida edi — onboarding qo'shilganda
 * nusxalanishi kerak bo'lardi va ikkalasi vaqt o'tib bir-biridan
 * ajralib ketardi.
 */

// ── Tugmalar ───────────────────────────────────────────────────────

interface ButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function PrimaryButton({ label, onPress, loading, disabled, style }: ButtonProps) {
  const inactive = loading || disabled;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        pressed && styles.pressed,
        inactive && styles.inactive,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={Colors.brandContrast} />
      ) : (
        <Text style={styles.primaryButtonText}>{label}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, disabled }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryButton,
        pressed && styles.pressed,
        disabled && styles.inactive,
      ]}>
      <Text style={styles.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}

/**
 * Qaytarib bo'lmaydigan amal: bekor qilish, rad etish, voz kechish.
 *
 * Asosiy tugmadan RANGI bilan farq qiladi va shaklan ham to'ldirilgan
 * emas — foydalanuvchi uni bexosdan bosib yubormasligi kerak.
 */
export function DangerButton({ label, onPress, loading, disabled, style }: ButtonProps) {
  const inactive = loading || disabled;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.dangerButton,
        pressed && styles.pressed,
        inactive && styles.inactive,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={Colors.stop} />
      ) : (
        <Text style={styles.dangerButtonText}>{label}</Text>
      )}
    </Pressable>
  );
}

export function TextButton({ label, onPress, disabled }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}>
      <Text style={styles.textButtonText}>{label}</Text>
    </Pressable>
  );
}

// ── Maydon ─────────────────────────────────────────────────────────

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  /** Maydon ostidagi tushuntirish — xato bo'lsa u o'rniga xato chiqadi. */
  hint?: string;
  error?: string;
  editable?: boolean;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** Kiritish maydonining o'zi uchun — masalan kodni markazga tekislash. */
  style?: StyleProp<TextStyle>;
  /** Sabab kabi uzun matnlar uchun — bir necha qatorli maydon. */
  multiline?: boolean;
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  error,
  editable = true,
  keyboardType,
  maxLength,
  autoCapitalize = 'sentences',
  style,
  multiline = false,
}: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.inkFaint}
        editable={editable}
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        multiline={multiline}
        // Android'da ko'p qatorli maydon matnni vertikal markazga
        // qo'yadi — yozish tepadan boshlanishi kerak.
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          error ? styles.inputError : null,
          !editable && styles.inactive,
          style,
        ]}
      />
      {error ? (
        <Text style={styles.fieldError}>{error}</Text>
      ) : hint ? (
        <Text style={styles.fieldHint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/**
 * Bosiladigan maydon — tanlov ro'yxatini ochadi.
 *
 * React Native'da `<select>` yo'q, shuning uchun tanlov alohida
 * oynada ko'rsatiladi. Bu maydon faqat tanlanganini ko'rsatadi.
 */
export function PickerField({
  label,
  value,
  placeholder,
  onPress,
  error,
  disabled,
}: {
  label: string;
  value: string | null;
  placeholder: string;
  onPress: () => void;
  error?: string;
  disabled?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.input,
          styles.pickerInput,
          error ? styles.inputError : null,
          pressed && styles.pressed,
          disabled && styles.inactive,
        ]}>
        <Text style={value ? styles.pickerValue : styles.pickerPlaceholder} numberOfLines={1}>
          {value ?? placeholder}
        </Text>
        <Text style={styles.pickerChevron}>⌄</Text>
      </Pressable>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

// ── Sarlavha ───────────────────────────────────────────────────────

/**
 * Ichki ekran sarlavhasi — orqaga tugmasi bilan.
 *
 * Navigatorning o'z sarlavhasi o'chirilgan (`headerShown: false`),
 * chunki uning ko'rinishi platformaga qarab o'zgaradi va qorong'i
 * temaga moslash uchun baribir qo'lda bo'yash kerak bo'lardi. Shu
 * komponent ikkala platformada bir xil chiqadi.
 */
export function ScreenHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Orqaga"
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          onPress={() => {
            tapFeedback();
            onBack();
          }}
          style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}>
          <Ionicons name="chevron-back" size={22} color={Colors.ink} style={styles.backIconFix} />
        </Pressable>
      ) : null}
      <Text style={styles.headerTitle} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

// ── Xabar ──────────────────────────────────────────────────────────

export function Notice({
  tone,
  title,
  body,
}: {
  tone: 'stop' | 'wait' | 'neutral';
  title: string;
  body: string;
}) {
  const color = tone === 'stop' ? Colors.stop : tone === 'wait' ? Colors.wait : Colors.ink;

  return (
    <View style={[styles.card, tone !== 'neutral' && { borderColor: color }]}>
      <Text style={[styles.cardTitle, { color }]}>{title}</Text>
      <Text style={styles.cardBody}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  primaryButton: {
    backgroundColor: Colors.brand,
    borderRadius: Radius.md,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: Colors.brandContrast,
    fontSize: FontSize.body,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: Colors.surfaceRaised,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: Colors.ink,
    fontSize: FontSize.label,
    fontWeight: '500',
  },
  textButton: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textButtonText: {
    color: Colors.inkFaint,
    fontSize: FontSize.label,
  },
  field: {
    gap: Spacing.xs,
  },
  fieldLabel: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    fontWeight: '500',
  },
  input: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    minHeight: 52,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    color: Colors.ink,
    fontSize: FontSize.body,
  },
  inputMultiline: {
    minHeight: 96,
    paddingTop: Spacing.md,
  },
  inputError: {
    borderColor: Colors.stop,
  },
  dangerButton: {
    borderColor: Colors.stop,
    borderWidth: 1,
    borderRadius: Radius.md,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerButtonText: {
    color: Colors.stop,
    fontSize: FontSize.label,
    fontWeight: '600',
  },
  fieldHint: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
  },
  fieldError: {
    color: Colors.stop,
    fontSize: FontSize.caption,
  },
  pickerInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pickerValue: {
    color: Colors.ink,
    fontSize: FontSize.body,
    flexShrink: 1,
  },
  pickerPlaceholder: {
    color: Colors.inkFaint,
    fontSize: FontSize.body,
    flexShrink: 1,
  },
  pickerChevron: {
    color: Colors.inkMuted,
    fontSize: FontSize.title,
    marginTop: -8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonPressed: {
    backgroundColor: Colors.surfaceRaised,
    borderColor: Colors.brand,
    transform: [{ scale: 0.94 }],
  },
  backIconFix: {
    marginLeft: -1,
  },
  headerTitle: {
    color: Colors.ink,
    fontSize: FontSize.title,
    fontWeight: '700',
    flexShrink: 1,
    letterSpacing: -0.3,
  },
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: FontSize.title,
    fontWeight: '600',
    textAlign: 'center',
  },
  cardBody: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    textAlign: 'center',
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.75,
  },
  inactive: {
    opacity: 0.6,
  },
});
