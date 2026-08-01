import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { tapFeedback } from '@/realtime/alert';
import { Colors, Radius, Spacing } from '@/theme/tokens';

/**
 * Pastki navigatsiya.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Ekranning ASOSIY amali (buyurtma berish, ishni boshlash) sahifa
 *  ichida, tepada. Shuning uchun pastda faqat navigatsiya qoladi va u
 *  to'liq shu vazifaga bag'ishlanadi.
 *
 *  Expo Router'ning `Tabs` navigatorini ISHLATMAYMIZ: u faqat
 *  `(tabs)` guruhidagi ekranlarni boshqaradi, bizda esa tab
 *  ostidagi ekranlar (buyurtma tafsiloti, balans, profil tahriri)
 *  bir xil stack'da yashaydi va tab paneli ular ustida ko'rinmasligi
 *  kerak. Oddiy panel bu talabni to'g'ridan-to'g'ri ifodalaydi.
 * ══════════════════════════════════════════════════════════════════════
 */

const TABS = [
  { path: '/home', label: 'Asosiy', icon: '⌂' },
  { path: '/history', label: 'Tarix', icon: '◷' },
  { path: '/profile', label: 'Profil', icon: '☺' },
] as const;

/** Panel ko'rinadigan ekranlar — qolganlarida u chizilmaydi. */
const TAB_ROUTES: readonly string[] = TABS.map((tab) => tab.path);

export function TabBar() {
  const pathname = usePathname();

  if (!TAB_ROUTES.includes(pathname)) return null;

  return (
    <SafeAreaView edges={['bottom']} style={styles.bar}>
      <View style={styles.row}>
        {TABS.map((tab) => {
          const active = pathname === tab.path;

          return (
            <Pressable
              key={tab.path}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
              onPress={() => {
                if (active) return;
                tapFeedback();
                // `replace` — tab'lar orasida o'tish tarix to'plamasin.
                // Aks holda "orqaga" tugmasi foydalanuvchini o'zi
                // bosgan tab'lar bo'ylab teskari yurgizardi.
                router.replace(tab.path);
              }}
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
              <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
                <Text style={[styles.icon, active && styles.iconActive]}>{tab.icon}</Text>
              </View>
              <Text style={[styles.label, active && styles.labelActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: Colors.surface,
    borderTopColor: Colors.border,
    borderTopWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  iconWrap: {
    width: 56,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: 'rgba(30, 136, 229, 0.18)',
  },
  icon: {
    color: Colors.inkMuted,
    fontSize: 20,
  },
  iconActive: {
    color: Colors.brand,
  },
  label: {
    color: Colors.inkMuted,
    fontSize: 11,
  },
  labelActive: {
    color: Colors.brand,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.6,
  },
});
