import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow } from '../theme/colors';
import { useI18n } from '../i18n';
import { useElapsedSeconds, useStore } from '../services/store';
import { BOTTOM_NAV_BASE_HEIGHT } from './BottomNav';

export const formatTimer = (totalSec: number): string => {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};

/**
 * Persistent Quick-Access SOS button visible on EVERY screen (Requirement #5).
 * When the emergency bite timer is running, it also displays the live elapsed time.
 */
interface SOSProps {
  /** Set false on screens without BottomNav (e.g. first-launch login screen inside SafeAreaView). */
  hasBottomNav?: boolean;
}

export const SOSButton: React.FC<SOSProps> = React.memo(({ hasBottomNav = true }) => {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { openEmergencyModal, biteTimerStart } = useStore();
  const elapsedSeconds = useElapsedSeconds(biteTimerStart);

  const bottomOffset = hasBottomNav
    ? BOTTOM_NAV_BASE_HEIGHT + Math.max(insets.bottom, 10) + 14
    : 20;

  return (
    <View style={[styles.anchor, { bottom: bottomOffset }]} pointerEvents="box-none">
      <Pressable
        onPress={openEmergencyModal}
        accessibilityRole="button"
        accessibilityLabel={t.call112}
        style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
      >
        <View style={styles.pulseDot} />
        <Ionicons name="call" size={18} color={colors.white} />
        <Text style={styles.label}>
          {biteTimerStart ? `${t.sosShort} • ${formatTimer(elapsedSeconds)}` : t.sos}
        </Text>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    right: 16,
    zIndex: 40,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.crimson,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.white,
    ...shadow.elevated,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FEE2E2',
  },
  label: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  pressed: {
    transform: [{ scale: 0.96 }],
    backgroundColor: colors.crimsonDark,
  },
});
