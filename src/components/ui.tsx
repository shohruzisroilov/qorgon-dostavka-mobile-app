import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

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
        style={[
          styles.input,
          error ? styles.inputError : null,
          !editable && styles.inactive,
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
  inputError: {
    borderColor: Colors.stop,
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
