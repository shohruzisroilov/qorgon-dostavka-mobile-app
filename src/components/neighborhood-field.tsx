import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, NetworkError } from '@/api/http';
import { listNeighborhoods } from '@/api/profile';
import type { NeighborhoodDto } from '@/api/types';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';
import { Notice, PickerField } from './ui';

/**
 * Mahalla tanlash maydoni — ro'yxatni O'ZI yuklaydi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Ikki ekranda kerak: onboarding'da (birinchi tanlov) va profilni
 *  tahrirlashda (o'zgartirish). Ular orasidagi yagona farq — sarlavha.
 *
 *  Shuning uchun yuklash, xato, bo'shlik va tanlov oynasi HAMMASI shu
 *  yerda. Ekranlar faqat `value` va `onChange` ni beradi: ikkalasi
 *  vaqt o'tib bir-biridan ajralib ketmaydi.
 * ══════════════════════════════════════════════════════════════════════
 *
 * React Native'da `<select>` yo'q, shuning uchun tanlov pastdan
 * chiqadigan alohida oynada ko'rsatiladi.
 */
export function NeighborhoodField({
  label = 'Mahallangiz',
  value,
  onChange,
  disabled,
}: {
  label?: string;
  value: string | null;
  onChange: (neighborhoodId: string) => void;
  disabled?: boolean;
}) {
  const [items, setItems] = useState<NeighborhoodDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        setError(null);
        const data = await listNeighborhoods(controller.signal);
        setItems(data);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err instanceof NetworkError || err instanceof ApiError
            ? err.message
            : 'Mahallalarni yuklab bo\'lmadi',
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, []);

  const selectedName = useMemo(
    () => items.find((item) => item.id === value)?.name.trim() ?? null,
    [items, value],
  );

  if (loading) {
    return (
      <View style={styles.state}>
        <ActivityIndicator color={Colors.brand} />
        <Text style={styles.stateText}>Mahallalar yuklanmoqda…</Text>
      </View>
    );
  }

  if (error) {
    return <Notice tone="stop" title="Xatolik" body={error} />;
  }

  if (items.length === 0) {
    return (
      <Notice
        tone="wait"
        title="Mahalla topilmadi"
        body="Hozircha mahalla qo'shilmagan. Administrator mahalla qo'shgach, qayta urinib ko'ring."
      />
    );
  }

  return (
    <>
      <PickerField
        label={label}
        placeholder="Mahallangizni tanlang"
        value={selectedName}
        disabled={disabled}
        onPress={() => setPickerOpen(true)}
      />

      <Modal
        visible={pickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setPickerOpen(false)}
        statusBarTranslucent>
        <View style={styles.backdrop}>
          {/* Fon bosilsa yopiladi — Android'dagi "orqaga" bilan bir xil. */}
          <Pressable style={styles.flex} onPress={() => setPickerOpen(false)} />

          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>Mahallangizni tanlang</Text>

            <FlatList
              data={items}
              keyExtractor={(item) => item.id}
              style={styles.list}
              renderItem={({ item }) => {
                const selected = item.id === value;

                return (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      onChange(item.id);
                      setPickerOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      selected && styles.optionSelected,
                      pressed && styles.pressed,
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
    </>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  state: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  stateText: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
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
    maxHeight: '70%',
    paddingTop: Spacing.md,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.borderStrong,
    marginBottom: Spacing.md,
  },
  sheetTitle: {
    color: Colors.ink,
    fontSize: FontSize.title,
    fontWeight: '600',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  list: {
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
  pressed: {
    opacity: 0.7,
  },
});
