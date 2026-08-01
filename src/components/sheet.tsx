import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Pastdan chiqadigan oyna.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  NEGA MODAL, TO'LIQ EKRAN EMAS
 *
 *  Bu oynalarning hammasi bitta savolga javob so'raydi: "summani
 *  kiriting", "sababni yozing", "qaysi kuryer?". Ular ORTIDA turgan
 *  ro'yxat kontekst beradi — qaysi buyurtma haqida gap ketayotgani
 *  ko'rinib turishi kerak.
 *
 *  To'liq ekranda foydalanuvchi kontekstni yo'qotadi va "qaysi
 *  buyurtma edi?" deb orqaga qaytishga majbur bo'ladi.
 * ══════════════════════════════════════════════════════════════════════
 */
export function Sheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.backdrop}>
          {/* Fon bosilsa yopiladi — Android'dagi "orqaga" bilan bir xil. */}
          <Pressable style={styles.flex} onPress={onClose} />

          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <View style={styles.handle} />

            <View style={styles.header}>
              <Text style={styles.title}>{title}</Text>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </View>

            <View style={styles.body}>{children}</View>
          </SafeAreaView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    paddingTop: Spacing.md,
    maxHeight: '85%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.borderStrong,
  },
  header: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    gap: Spacing.xs,
  },
  title: {
    color: Colors.ink,
    fontSize: FontSize.title,
    fontWeight: '600',
  },
  subtitle: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    lineHeight: 20,
  },
  body: {
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
});
