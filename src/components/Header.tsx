import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { Language } from '../types';
import { useStore } from '../services/store';

interface Props {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  onOpenAccount?: () => void;
}

const LANG_OPTIONS: { code: Language; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'mr', label: 'मरा' },
  { code: 'hi', label: 'हिं' },
];

export const Header: React.FC<Props> = React.memo(({ title, subtitle, showBack, onBack, onOpenAccount }) => {
  const { lang, setLang, t } = useI18n();
  const { supabaseEnabled, activeUser, isOnline, isSyncing, pendingSyncCount, syncNow } = useStore();

  const statusIcon: keyof typeof Ionicons.glyphMap = isSyncing
    ? 'sync'
    : isOnline
    ? supabaseEnabled
      ? 'cloud-done'
      : 'wifi'
    : 'cloud-offline';
  const statusColor = isSyncing ? '#93C5FD' : isOnline ? '#A7F3D0' : '#FDE68A';
  const statusLabel = isSyncing
    ? t.netSyncing
    : isOnline
    ? supabaseEnabled
      ? t.netOnlineLive
      : t.netOnline
    : t.netOffline;

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.left}>
          {showBack && onBack ? (
            <Pressable
              onPress={onBack}
              accessibilityLabel={t.back}
              style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.white} />
            </Pressable>
          ) : (
            <View style={styles.emblem}>
              <Ionicons name="shield-checkmark" size={18} color={colors.tealSoft} />
            </View>
          )}
          <View style={styles.titleWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.langPill}>
          {LANG_OPTIONS.map((opt) => {
            const active = lang === opt.code;
            return (
              <Pressable
                key={opt.code}
                onPress={() => setLang(opt.code)}
                style={[styles.langBtn, active && styles.langBtnActive]}
              >
                <Text style={[styles.langText, active && styles.langTextActive]}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.statusRow}>
        <Pressable
          onPress={() => syncNow()}
          style={({ pressed }) => [styles.offlineChip, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t.netSyncNow}
        >
          <Ionicons name={statusIcon} size={12} color={statusColor} />
          <Text style={styles.offlineText} numberOfLines={1}>
            {statusLabel}
            {pendingSyncCount > 0 ? ` • ${pendingSyncCount} ${t.netPending}` : ''}
          </Text>
        </Pressable>

        {onOpenAccount ? (
          <Pressable
            onPress={onOpenAccount}
            style={({ pressed }) => [
              styles.accountChip,
              activeUser ? styles.accountChipSignedIn : null,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name={activeUser ? 'person-circle' : 'person-outline'}
              size={14}
              color={activeUser ? '#A7F3D0' : '#E2E8F0'}
            />
            <Text style={styles.accountText} numberOfLines={1}>
              {activeUser ? activeUser.fullName.split(' ')[0] : t.userSignIn}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.navy,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblem: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: 'rgba(13,148,136,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subtitle: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 1,
  },
  langPill: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: radius.pill,
    padding: 2,
  },
  langBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  langBtnActive: {
    backgroundColor: colors.white,
  },
  langText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
  },
  langTextActive: {
    color: colors.navy,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 8,
  },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    maxWidth: 150,
  },
  accountChipSignedIn: {
    backgroundColor: 'rgba(13,148,136,0.38)',
  },
  accountText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  offlineChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  offlineText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.75,
  },
});
