import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AsvStatus } from '../types';
import { asvStatusStyle, radius } from '../theme/colors';
import { useI18n } from '../i18n';

interface Props {
  status: AsvStatus;
  compact?: boolean;
}

export const StatusBadge: React.FC<Props> = ({ status, compact = false }) => {
  const { t } = useI18n();
  const s = asvStatusStyle[status];

  const label =
    status === 'available'
      ? t.statusAvailable
      : status === 'unavailable'
      ? t.statusUnavailable
      : status === 'verification_overdue'
      ? t.statusOverdue
      : t.statusNotReported;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: s.bg, borderColor: s.border },
        compact && styles.compact,
      ]}
    >
      <Ionicons name={s.icon} size={compact ? 12 : 14} color={s.fg} />
      <Text style={[styles.text, { color: s.fg }, compact && styles.compactText]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  compact: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
  compactText: {
    fontSize: 11,
  },
});
