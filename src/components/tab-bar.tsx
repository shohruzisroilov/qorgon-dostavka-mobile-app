import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { tapFeedback } from '@/realtime/alert';
import { Colors, Radius, Spacing } from '@/theme/tokens';

type IconName = keyof typeof Ionicons.glyphMap;

interface TabItem {
  path: '/home' | '/history' | '/profile';
  label: string;
  activeIcon: IconName;
  inactiveIcon: IconName;
}

const TABS: readonly TabItem[] = [
  { path: '/home', label: 'Asosiy', activeIcon: 'home', inactiveIcon: 'home-outline' },
  { path: '/history', label: 'Tarix', activeIcon: 'time', inactiveIcon: 'time-outline' },
  { path: '/profile', label: 'Profil', activeIcon: 'person', inactiveIcon: 'person-outline' },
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
          const iconName = active ? tab.activeIcon : tab.inactiveIcon;

          return (
            <Pressable
              key={tab.path}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
              onPress={() => {
                if (active) return;
                tapFeedback();
                router.replace(tab.path);
              }}
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
              <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
                <Ionicons
                  name={iconName}
                  size={22}
                  color={active ? Colors.brand : Colors.inkMuted}
                />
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
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    borderTopWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xs,
    paddingHorizontal: Spacing.md,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  iconWrap: {
    width: 52,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: 'rgba(30, 136, 229, 0.16)',
  },
  label: {
    color: Colors.inkMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  labelActive: {
    color: Colors.brand,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.96 }],
  },
});
