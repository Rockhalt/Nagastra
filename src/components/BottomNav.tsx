import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RouteName } from '../types';
import { colors } from '../theme/colors';
import { useI18n } from '../i18n';

export const BOTTOM_NAV_BASE_HEIGHT = 60;

interface Props {
  activeRoute: RouteName;
  onNavigate: (route: RouteName) => void;
}

export const BottomNav: React.FC<Props> = React.memo(({ activeRoute, onNavigate }) => {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 10);

  const tabs: { route: RouteName; label: string; icon: keyof typeof Ionicons.glyphMap; match: RouteName[] }[] = [
    { route: 'home', label: t.navHome, icon: 'home', match: ['home', 'user_auth', 'staff_portal', 'admin_portal'] },
    { route: 'hospitals', label: t.navHospitals, icon: 'medkit', match: ['hospitals', 'hospital_detail'] },
    { route: 'first_aid', label: t.navFirstAid, icon: 'heart', match: ['first_aid'] },
    { route: 'snakes', label: t.navSnakes, icon: 'eye', match: ['snakes', 'snake_identify'] },
    { route: 'rescue', label: t.navRescue, icon: 'shield', match: ['rescue', 'sighting'] },
  ];

  return (
    <View style={[styles.bar, { paddingBottom: bottomPad }]}>
      {tabs.map((tab) => {
        const active = tab.match.includes(activeRoute);
        return (
          <Pressable
            key={tab.route}
            onPress={() => onNavigate(tab.route)}
            style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}
            android_ripple={{ color: '#E2E8F0', borderless: true }}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
          >
            <Ionicons
              name={active ? tab.icon : (`${tab.icon}-outline` as keyof typeof Ionicons.glyphMap)}
              size={22}
              color={active ? colors.navy : colors.slate}
            />
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    paddingHorizontal: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 52,
  },
  tabPressed: {
    opacity: 0.65,
    transform: [{ scale: 0.94 }],
  },
  label: {
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.slate,
  },
  labelActive: {
    color: colors.navy,
    fontWeight: '800',
  },
});
