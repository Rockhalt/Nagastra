import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DO_NOT_ITEMS, FIRST_AID_STEPS, RED_FLAG_ENTRIES } from '../data/firstAid';
import { BiteSite } from '../types';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useElapsedSeconds, useStore } from '../services/store';
import { callPhoneNumber } from '../services/geo';
import { BITE_SITE_LABELS } from '../services/share';
import { speakSequence, speakSingle, stopSpeaking } from '../services/voice';
import { Card } from '../components/Card';
import { DoctorSummaryCard } from '../components/DoctorSummaryCard';
import { formatTimer } from '../components/SOSButton';

const BITE_SITES: BiteSite[] = ['foot_ankle', 'lower_leg', 'hand_finger', 'arm', 'other'];

export const FirstAidScreen: React.FC = () => {
  const { t, lang, loc } = useI18n();
  const {
    biteTimerStart,
    startBiteTimer,
    stopBiteTimer,
    biteLog,
    setBiteSite,
    toggleBiteSymptom,
    setBiteNotes,
    logEmergencyEvent,
  } = useStore();
  const elapsedSeconds = useElapsedSeconds(biteTimerStart);

  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isPlayingFull, setIsPlayingFull] = useState(false);

  // Cleanly stop offline audio when leaving screen or switching language
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, [lang]);

  const reminder =
    elapsedSeconds >= 3600
      ? t.reminder60
      : elapsedSeconds >= 1800
      ? t.reminder30
      : elapsedSeconds >= 900
      ? t.reminder15
      : t.biteTimerHint;

  const handleToggleFullGuide = () => {
    if (isPlayingFull || speakingId) {
      stopSpeaking();
      setIsPlayingFull(false);
      setSpeakingId(null);
      return;
    }

    const queue = [
      ...DO_NOT_ITEMS.slice(0, 3).map((item) => ({
        id: item.id,
        text: `${loc(item.title)}. ${loc(item.reason)}`,
      })),
      ...FIRST_AID_STEPS.map((step) => ({
        id: step.id,
        text: `${step.stepNumber}. ${loc(step.title)}. ${loc(step.body)}`,
      })),
    ];
    setIsPlayingFull(true);
    speakSequence(
      queue,
      lang,
      (id) => setSpeakingId(id),
      () => {
        setIsPlayingFull(false);
        setSpeakingId(null);
      }
    );
  };

  const handleSpeakItem = (id: string, text: string) => {
    if (speakingId === id && !isPlayingFull) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setIsPlayingFull(false);
    setSpeakingId(id);
    speakSingle(
      text,
      lang,
      () => setSpeakingId(null),
      () => setSpeakingId(null)
    );
  };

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

      {/* Offline Voice Guide Bar (EN / MR / HI) */}
      <Pressable
        onPress={handleToggleFullGuide}
        style={({ pressed }) => [
          styles.voiceBar,
          (isPlayingFull || speakingId) ? styles.voiceBarActive : null,
          pressed && { opacity: 0.9 },
        ]}
      >
        <View style={styles.voiceIconWrap}>
          <Ionicons
            name={isPlayingFull || speakingId ? 'stop' : 'volume-high'}
            size={20}
            color={colors.white}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.voiceTitle}>
            {isPlayingFull || speakingId ? t.voiceStop : t.voiceListenFull}
          </Text>
          <Text style={styles.voiceSub}>
            {isPlayingFull || speakingId ? t.voiceSpeaking : t.voiceTapToHear}
          </Text>
        </View>
        <Ionicons
          name={isPlayingFull || speakingId ? 'pause-circle' : 'play-circle'}
          size={28}
          color={colors.white}
        />
      </Pressable>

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
        {DO_NOT_ITEMS.map((item) => {
          const isSpeaking = speakingId === item.id;
          return (
            <View
              key={item.id}
              style={[styles.dontCard, isSpeaking && styles.speakingOutline]}
            >
              <Ionicons name="ban" size={20} color={colors.crimsonDark} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.dontItemTitle}>{loc(item.title)}</Text>
                <Text style={styles.dontItemReason}>{loc(item.reason)}</Text>
              </View>
              <Pressable
                onPress={() => handleSpeakItem(item.id, `${loc(item.title)}. ${loc(item.reason)}`)}
                hitSlop={8}
                style={[styles.speakerBtn, isSpeaking && styles.speakerBtnActive]}
                accessibilityLabel={t.voiceListenFull}
              >
                <Ionicons
                  name={isSpeaking ? 'stop' : 'volume-medium'}
                  size={16}
                  color={isSpeaking ? colors.white : colors.crimsonDark}
                />
              </Pressable>
            </View>
          );
        })}
      </View>

      {/* Step-by-step: What TO DO */}
      <View style={[styles.sectionHeader, { marginTop: 8 }]}>
        <Ionicons name="checkmark-circle" size={20} color={colors.tealDark} />
        <Text style={[styles.sectionTitle, { color: colors.tealDark }]}>{t.doTitle}</Text>
      </View>
      <View style={{ gap: 10 }}>
        {FIRST_AID_STEPS.map((step) => {
          const isSpeaking = speakingId === step.id;
          return (
            <Card
              key={step.id}
              style={[styles.stepCard, isSpeaking && styles.speakingOutlineTeal]}
            >
              <View style={styles.stepBadge}>
                <Text style={styles.stepNumber}>{step.stepNumber}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>{loc(step.title)}</Text>
                <Text style={styles.stepBody}>{loc(step.body)}</Text>
              </View>
              <Pressable
                onPress={() =>
                  handleSpeakItem(
                    step.id,
                    `${step.stepNumber}. ${loc(step.title)}. ${loc(step.body)}`
                  )
                }
                hitSlop={8}
                style={[styles.speakerBtnTeal, isSpeaking && styles.speakerBtnActiveTeal]}
                accessibilityLabel={t.voiceListenFull}
              >
                <Ionicons
                  name={isSpeaking ? 'stop' : 'volume-medium'}
                  size={16}
                  color={isSpeaking ? colors.white : colors.tealDark}
                />
              </Pressable>
            </Card>
          );
        })}
      </View>

      {/* Interactive Bite Site & Symptom Tracker */}
      <Card style={styles.redFlagCard}>
        <View style={styles.sectionHeader}>
          <Ionicons name="pulse" size={18} color="#92400E" />
          <Text style={[styles.sectionTitle, { color: '#92400E', fontSize: 15 }]}>
            {t.symptomTrackerTitle}
          </Text>
        </View>
        <Text style={styles.trackerHint}>{t.symptomTrackerHint}</Text>

        <Text style={styles.subLbl}>{t.biteSiteLabel}</Text>
        <View style={styles.siteRow}>
          {BITE_SITES.map((site) => {
            const active = biteLog.biteSite === site;
            return (
              <Pressable
                key={site}
                onPress={() => setBiteSite(site)}
                style={[styles.siteChip, active && styles.siteChipActive]}
              >
                <Text style={[styles.siteChipText, active && { color: colors.white }]}>
                  {loc(BITE_SITE_LABELS[site])}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: 8, marginTop: 10 }}>
          {RED_FLAG_ENTRIES.map((entry) => {
            const checked = biteLog.symptoms.find((s) => s.id === entry.id);
            return (
              <Pressable
                key={entry.id}
                onPress={() => toggleBiteSymptom(entry.id)}
                style={[styles.symCheckRow, checked && styles.symCheckRowActive]}
              >
                <Ionicons
                  name={checked ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={checked ? colors.crimsonDark : '#92400E'}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.flagText, checked && { fontWeight: '800', color: '#7F1D1D' }]}>
                    {loc(entry.label)}
                  </Text>
                  {checked ? (
                    <Text style={styles.symTimeTag}>
                      Noted at{' '}
                      {new Date(checked.notedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          value={biteLog.notes}
          onChangeText={setBiteNotes}
          placeholder={t.symptomNotesPlaceholder}
          placeholderTextColor="#92400E"
          multiline
          style={styles.notesInput}
        />
      </Card>

      {/* Doctor Summary Card + 1-Tap SMS (Offline), WhatsApp & Share */}
      <DoctorSummaryCard />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: 12, paddingBottom: 115 },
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
  offlineBadgeText: { color: colors.tealDark, fontSize: 12, fontWeight: '800' },
  callChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.crimson,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  callChipText: { color: colors.white, fontSize: 13, fontWeight: '900' },
  voiceBar: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  voiceBarActive: { backgroundColor: colors.indigo },
  voiceIconWrap: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceTitle: { color: colors.white, fontSize: 14.5, fontWeight: '900' },
  voiceSub: { color: '#CBD5E1', fontSize: 11.5, marginTop: 1 },
  timerCard: { borderColor: colors.crimsonBorder, backgroundColor: colors.surface },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timerEyebrow: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  liveTag: { fontSize: 11, fontWeight: '900', color: colors.crimsonDark },
  timerDigits: {
    fontSize: 38,
    fontWeight: '900',
    color: colors.crimsonDark,
    marginVertical: 4,
    fontVariant: ['tabular-nums'],
  },
  timerHint: { fontSize: 13, color: colors.textSecondary, lineHeight: 18 },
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
  timerBtnText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '900' },
  dontBanner: { backgroundColor: colors.crimsonDark, padding: spacing.md, borderRadius: radius.md },
  dontBannerText: { color: colors.white, fontSize: 12.5, fontWeight: '700', lineHeight: 18 },
  dontCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.crimsonSoft,
    borderWidth: 1.5,
    borderColor: colors.crimsonBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'flex-start',
  },
  speakingOutline: { borderColor: colors.indigo, borderWidth: 2 },
  speakingOutlineTeal: { borderColor: colors.indigo, borderWidth: 2 },
  dontItemTitle: { fontSize: 14, fontWeight: '800', color: '#7F1D1D' },
  dontItemReason: { fontSize: 12.5, color: '#991B1B', marginTop: 2, lineHeight: 17 },
  speakerBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(220,38,38,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerBtnActive: { backgroundColor: colors.indigo },
  speakerBtnTeal: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerBtnActiveTeal: { backgroundColor: colors.indigo },
  stepCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1.5, borderColor: colors.border },
  stepBadge: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.tealDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepNumber: { color: colors.white, fontSize: 14, fontWeight: '900' },
  stepTitle: { fontSize: 14.5, fontWeight: '800', color: colors.text },
  stepBody: { fontSize: 13, color: colors.textSecondary, marginTop: 3, lineHeight: 19 },
  redFlagCard: { backgroundColor: colors.amberSoft, borderColor: '#FCD34D', gap: 8 },
  trackerHint: { fontSize: 12, color: '#78350F', lineHeight: 17 },
  subLbl: { fontSize: 12, fontWeight: '800', color: '#92400E', marginTop: 4 },
  siteRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  siteChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  siteChipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  siteChipText: { fontSize: 12, fontWeight: '700', color: '#78350F' },
  symCheckRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  symCheckRowActive: { backgroundColor: colors.crimsonSoft, borderColor: colors.crimsonBorder },
  flagText: { fontSize: 13, color: '#78350F', lineHeight: 18 },
  symTimeTag: { fontSize: 11, color: colors.crimsonDark, fontWeight: '700', marginTop: 2 },
  notesInput: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FCD34D',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.text,
    minHeight: 56,
    textAlignVertical: 'top',
    marginTop: 4,
  },
});
