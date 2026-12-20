import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DO_NOT_ITEMS, FIRST_AID_STEPS, RED_FLAG_SIGNS } from '../data/firstAid';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useStore } from '../services/store';
import { callPhoneNumber } from '../services/geo';
import { Card } from '../components/Card';
import { formatTimer } from '../components/SOSButton';

export const FirstAidScreen: React.FC = () => {
  const { t, loc } = useI18n();
  const { biteTimerStart, elapsedSeconds, startBiteTimer, stopBiteTimer, logEmergencyEvent } = useStore();

  const reminder =
    elapsedSeconds >= 3600
      ? t.reminder60
      : elapsedSeconds >= 1800
      ? t.reminder30
      : elapsedSeconds >= 900
      ? t.reminder15
      : t.biteTimerHint;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Offline badge + Emergency 112 */}
      <View style={styles.topRow}>
        <View style={styles.offlineBadge}>
          <Ionicons name="checkmark-circle" size={14} color={colors.tealDark} />
          <Text style={styles.offlineBadgeText}>{t.firstAidOfflineBadge}</Text>
        </View>
        <Pressable
          onPress={() => {
            logEmergencyEvent(true, null, '112 dialed from First Aid guide.');
            if (!biteTimerStart) startBiteTimer();
            callPhoneNumber('112');
          }}
          style={styles.callChip}
        >
          <Ionicons name="call" size={14} color={colors.white} />
          <Text style={styles.callChipText}>112</Text>
        </Pressable>
      </View>

      {/* Live Bite Timer Card */}
      <Card style={styles.timerCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.timerEyebrow}>{t.biteTimerTitle}</Text>
          {biteTimerStart ? <Text style={styles.liveTag}>● LIVE</Text> : null}
        </View>
        <Text style={styles.timerDigits}>{formatTimer(elapsedSeconds)}</Text>
        <Text style={styles.timerHint}>{reminder}</Text>
        <View style={{ marginTop: 12 }}>
          {!biteTimerStart ? (
            <Pressable onPress={startBiteTimer} style={styles.timerBtnStart}>
              <Ionicons name="timer" size={18} color={colors.white} />
              <Text style={styles.timerBtnText}>{t.biteTimerStart}</Text>
            </Pressable>
          ) : (
            <Pressable onPress={stopBiteTimer} style={styles.timerBtnStop}>
              <Ionicons name="refresh" size={18} color={colors.crimsonDark} />
              <Text style={[styles.timerBtnText, { color: colors.crimsonDark }]}>{t.biteTimerStop}</Text>
            </Pressable>
          )}
        </View>
      </Card>

      {/* CRITICAL: What NOT to do */}
      <View style={styles.sectionHeader}>
        <Ionicons name="close-circle" size={20} color={colors.crimsonDark} />
        <Text style={[styles.sectionTitle, { color: colors.crimsonDark }]}>{t.dontTitle}</Text>
      </View>
      <View style={styles.dontBanner}>
        <Text style={styles.dontBannerText}>{t.dontBanner}</Text>
      </View>
      <View style={{ gap: 8 }}>
        {DO_NOT_ITEMS.map((item) => (
          <View key={item.id} style={styles.dontCard}>
            <Ionicons name="ban" size={20} color={colors.crimsonDark} style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.dontItemTitle}>{loc(item.title)}</Text>
              <Text style={styles.dontItemReason}>{loc(item.reason)}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Step-by-step: What TO DO */}
      <View style={[styles.sectionHeader, { marginTop: 8 }]}>
        <Ionicons name="checkmark-circle" size={20} color={colors.tealDark} />
        <Text style={[styles.sectionTitle, { color: colors.tealDark }]}>{t.doTitle}</Text>
      </View>
      <View style={{ gap: 10 }}>
        {FIRST_AID_STEPS.map((step) => (
          <Card key={step.id} style={styles.stepCard}>
            <View style={styles.stepBadge}>
              <Text style={styles.stepNumber}>{step.stepNumber}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stepTitle}>{loc(step.title)}</Text>
              <Text style={styles.stepBody}>{loc(step.body)}</Text>
            </View>
          </Card>
        ))}
      </View>

      {/* Red Flag Warning Signs */}
      <Card style={styles.redFlagCard}>
        <View style={styles.sectionHeader}>
          <Ionicons name="alert-circle" size={18} color="#92400E" />
          <Text style={[styles.sectionTitle, { color: '#92400E', fontSize: 14 }]}>
            {t.redFlagTitle}
          </Text>
        </View>
        <View style={{ gap: 8, marginTop: 8 }}>
          {RED_FLAG_SIGNS.map((sign, idx) => (
            <View key={idx} style={styles.flagRow}>
              <View style={styles.flagDot} />
              <Text style={styles.flagText}>{loc(sign)}</Text>
            </View>
          ))}
        </View>
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: 12,
    paddingBottom: 110,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.tealSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  offlineBadgeText: {
    color: colors.tealDark,
    fontSize: 12,
    fontWeight: '800',
  },
  callChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.crimson,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  callChipText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '900',
  },
  timerCard: {
    borderColor: colors.crimsonBorder,
    backgroundColor: colors.surface,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timerEyebrow: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  liveTag: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.crimsonDark,
  },
  timerDigits: {
    fontSize: 38,
    fontWeight: '900',
    color: colors.crimsonDark,
    marginVertical: 4,
    fontVariant: ['tabular-nums'],
  },
  timerHint: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  timerBtnStart: {
    backgroundColor: colors.navy,
    borderRadius: radius.md,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  timerBtnStop: {
    backgroundColor: colors.crimsonSoft,
    borderRadius: radius.md,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: colors.crimsonBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  timerBtnText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  dontBanner: {
    backgroundColor: colors.crimsonDark,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  dontBannerText: {
    color: colors.white,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  dontCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.crimsonSoft,
    borderWidth: 1,
    borderColor: colors.crimsonBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  dontItemTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#7F1D1D',
  },
  dontItemReason: {
    fontSize: 12.5,
    color: '#991B1B',
    marginTop: 2,
    lineHeight: 17,
  },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepBadge: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.tealDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepNumber: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '900',
  },
  stepTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.text,
  },
  stepBody: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 3,
    lineHeight: 19,
  },
  redFlagCard: {
    backgroundColor: colors.amberSoft,
    borderColor: '#FCD34D',
  },
  flagRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  flagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#B45309',
    marginTop: 6,
  },
  flagText: {
    flex: 1,
    fontSize: 13,
    color: '#78350F',
    lineHeight: 18,
  },
});
