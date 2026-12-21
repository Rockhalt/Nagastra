import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DO_NOT_ITEMS, FIRST_AID_STEPS, RED_FLAG_ENTRIES } from '../data/firstAid';
import { colors, radius, shadow, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useElapsedSeconds, useStore } from '../services/store';
import { callPhoneNumber, formatCoords, haversineKm, openMapNavigation } from '../services/geo';
import { buildEmergencyMessage, sendEmergencySms, sendEmergencyWhatsApp } from '../services/share';
import { speakSequence, stopSpeaking } from '../services/voice';
import { formatTimer } from './SOSButton';
import { StatusBadge } from './StatusBadge';

interface Props {
  onGoToHospitals: () => void;
  onGoToFirstAid: () => void;
}

export const EmergencyModal: React.FC<Props> = React.memo(({ onGoToHospitals, onGoToFirstAid }) => {
  const { emergencyModalOpen } = useStore();
  if (!emergencyModalOpen) return null;
  return <EmergencyModalInner onGoToHospitals={onGoToHospitals} onGoToFirstAid={onGoToFirstAid} />;
});

const EmergencyModalInner: React.FC<Props> = ({ onGoToHospitals, onGoToFirstAid }) => {
  const { t, lang, loc } = useI18n();
  const insets = useSafeAreaInsets();
  const [isSpeaking, setIsSpeaking] = useState(false);
  const {
    activeUser,
    emergencyModalOpen,
    closeEmergencyModal,
    biteTimerStart,
    startBiteTimer,
    stopBiteTimer,
    biteLog,
    coords,
    resolvedAddress,
    refreshLocation,
    isLocating,
    hospitals,
    logEmergencyEvent,
  } = useStore();
  const elapsedSeconds = useElapsedSeconds(biteTimerStart);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const nearestAsv = useMemo(
    () =>
      hospitals
        .filter((h) => h.treatsSnakebite && h.asvStatus === 'available')
        .map((h) => ({
          hospital: h,
          distance: haversineKm(coords.latitude, coords.longitude, h.latitude, h.longitude),
        }))
        .sort((a, b) => a.distance - b.distance)[0],
    [hospitals, coords.latitude, coords.longitude]
  );

  const reminderText =
    elapsedSeconds >= 3600
      ? t.reminder60
      : elapsedSeconds >= 1800
      ? t.reminder30
      : elapsedSeconds >= 900
      ? t.reminder15
      : t.biteTimerHint;

  const handleCall112 = () => {
    logEmergencyEvent(true, nearestAsv?.hospital.id ?? null, 'Tapped 112 inside SOS emergency panel.');
    if (!biteTimerStart) startBiteTimer();
    callPhoneNumber('112');
  };

  const symptomLabels = biteLog.symptoms
    .map((s) => RED_FLAG_ENTRIES.find((e) => e.id === s.id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .map((x) => loc(x.label));

  const shareMessage = buildEmergencyMessage({
    lang,
    patientName: activeUser?.fullName,
    biteTimerStart,
    elapsedSeconds,
    biteSite: biteLog.biteSite,
    symptomLabels,
    coords,
    resolvedAddress,
    nearestHospital: nearestAsv ? { hospital: nearestAsv.hospital, distanceKm: nearestAsv.distance } : null,
    emergencyNotes: biteLog.notes,
  });

  const emgPhone = activeUser?.emergencyContactPhone || undefined;

  const handleToggleVoice = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speakSequence(
      [
        ...DO_NOT_ITEMS.slice(0, 3).map((d) => ({ id: d.id, text: loc(d.title) })),
        ...FIRST_AID_STEPS.slice(0, 3).map((s) => ({ id: s.id, text: `${loc(s.title)}. ${loc(s.body)}` })),
      ],
      lang,
      () => {},
      () => setIsSpeaking(false)
    );
  };

  return (
    <Modal visible={emergencyModalOpen} animationType="slide" transparent onRequestClose={closeEmergencyModal}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <Ionicons name="warning" size={24} color={colors.white} />
              <Text style={styles.headerTitle}>{t.emergencyTitle}</Text>
            </View>
            <Pressable onPress={closeEmergencyModal} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.white} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={[styles.body, { paddingBottom: Math.max(insets.bottom, 20) + 12 }]}>
            {/* One-tap 112 Emergency Button */}
            <Pressable
              onPress={handleCall112}
              style={({ pressed }) => [styles.call112Btn, pressed && { opacity: 0.9 }]}
            >
              <Ionicons name="call" size={28} color={colors.white} />
              <View style={{ flex: 1 }}>
                <Text style={styles.call112Text}>{t.call112}</Text>
                <Text style={styles.call112Sub}>{t.call112Sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color="#FEE2E2" />
            </Pressable>

            {/* One-tap SMS (offline!) & WhatsApp Location Share + Voice Readout */}
            <View style={styles.quickBtnRow}>
              <Pressable
                onPress={() => sendEmergencySms(shareMessage, emgPhone)}
                style={[styles.halfBtn, { backgroundColor: colors.navy }]}
              >
                <Ionicons name="chatbox-ellipses" size={16} color={colors.white} />
                <Text style={styles.halfBtnText}>{t.shareSmsBtn}</Text>
              </Pressable>
              <Pressable
                onPress={() => sendEmergencyWhatsApp(shareMessage, emgPhone)}
                style={[styles.halfBtn, { backgroundColor: '#15803D' }]}
              >
                <Ionicons name="logo-whatsapp" size={16} color={colors.white} />
                <Text style={styles.halfBtnText}>{t.shareWhatsAppBtn}</Text>
              </Pressable>
            </View>
            <Pressable
              onPress={handleToggleVoice}
              style={[styles.outlineBtn, { borderColor: isSpeaking ? colors.indigo : colors.navy, backgroundColor: isSpeaking ? colors.indigoSoft : colors.surface }]}
            >
              <Ionicons
                name={isSpeaking ? 'stop-circle' : 'volume-high'}
                size={18}
                color={isSpeaking ? colors.indigo : colors.navy}
              />
              <Text style={[styles.outlineBtnText, isSpeaking && { color: colors.indigo }]}>
                {isSpeaking ? t.voiceStop : t.voiceQuickPlay}
              </Text>
            </Pressable>

            {/* Bite Timer */}
            <View style={styles.timerCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.timerLabel}>{t.biteTimerTitle}</Text>
                {biteTimerStart ? (
                  <View style={styles.activeChip}>
                    <Text style={styles.activeChipText}>{t.biteTimerRunning}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.timerDigits}>{formatTimer(elapsedSeconds)}</Text>
              <Text style={styles.reminderText}>{reminderText}</Text>

              <View style={styles.timerActions}>
                {!biteTimerStart ? (
                  <Pressable onPress={startBiteTimer} style={styles.startTimerBtn}>
                    <Ionicons name="timer" size={18} color={colors.white} />
                    <Text style={styles.btnText}>{t.biteTimerStart}</Text>
                  </Pressable>
                ) : (
                  <Pressable onPress={stopBiteTimer} style={styles.stopTimerBtn}>
                    <Ionicons name="refresh" size={18} color={colors.crimsonDark} />
                    <Text style={[styles.btnText, { color: colors.crimsonDark }]}>{t.biteTimerStop}</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* GPS Location Block */}
            <View style={styles.gpsCard}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                  <Ionicons name="location" size={18} color={colors.navy} />
                  <Text style={styles.gpsTitle}>{t.yourLocation}</Text>
                </View>
                <Pressable onPress={() => refreshLocation()} style={styles.refreshBtn}>
                  <Ionicons name="locate" size={14} color={colors.navy} />
                  <Text style={styles.refreshText}>{isLocating ? t.loading : t.refreshGps}</Text>
                </Pressable>
              </View>
              <Text style={styles.coordsText}>
                {resolvedAddress ? `${resolvedAddress} • ` : ''}
                {formatCoords(coords)}
              </Text>
              <Text style={styles.coordsSub}>
                {coords.source === 'gps' ? t.gpsActive : t.gpsFallback}
              </Text>
            </View>

            {/* Nearest ASV Hospital quick card */}
            {nearestAsv ? (
              <View style={styles.nearestCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.nearestEyebrow}>{t.findNearestAsv}</Text>
                  <StatusBadge status={nearestAsv.hospital.asvStatus} compact />
                </View>
                <Text style={styles.nearestName}>{nearestAsv.hospital.name}</Text>
                <Text style={styles.nearestMeta}>
                  {nearestAsv.hospital.district} • {nearestAsv.distance.toFixed(1)} {t.kmAway}
                  {nearestAsv.hospital.vialsInStock !== null
                    ? ` • ${nearestAsv.hospital.vialsInStock} ${t.vials}`
                    : ''}
                </Text>
                <View style={styles.quickBtnRow}>
                  <Pressable
                    onPress={() => callPhoneNumber(nearestAsv.hospital.emergencyPhone || nearestAsv.hospital.phone)}
                    style={[styles.halfBtn, { backgroundColor: colors.navy }]}
                  >
                    <Ionicons name="call" size={16} color={colors.white} />
                    <Text style={styles.halfBtnText}>{t.callHospital}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      openMapNavigation(
                        nearestAsv.hospital.latitude,
                        nearestAsv.hospital.longitude,
                        nearestAsv.hospital.name
                      )
                    }
                    style={[styles.halfBtn, { backgroundColor: colors.teal }]}
                  >
                    <Ionicons name="navigate" size={16} color={colors.white} />
                    <Text style={styles.halfBtnText}>{t.navigate}</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* Shortcuts */}
            <View style={styles.quickBtnRow}>
              <Pressable
                onPress={() => {
                  closeEmergencyModal();
                  onGoToHospitals();
                }}
                style={[styles.outlineBtn, { flex: 1 }]}
              >
                <Ionicons name="medkit-outline" size={16} color={colors.navy} />
                <Text style={styles.outlineBtnText}>{t.navHospitals}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  closeEmergencyModal();
                  onGoToFirstAid();
                }}
                style={[styles.outlineBtn, { flex: 1 }]}
              >
                <Ionicons name="heart-outline" size={16} color={colors.tealDark} />
                <Text style={[styles.outlineBtnText, { color: colors.tealDark }]}>{t.navFirstAid}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '92%',
    overflow: 'hidden',
    ...shadow.elevated,
  },
  header: {
    backgroundColor: colors.crimson,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '900',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: spacing.lg,
    gap: 12,
    paddingBottom: 28,
  },
  call112Btn: {
    backgroundColor: colors.crimsonDark,
    borderRadius: radius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  call112Text: {
    color: colors.white,
    fontSize: 19,
    fontWeight: '900',
  },
  call112Sub: {
    color: '#FEE2E2',
    fontSize: 12,
    marginTop: 2,
  },
  timerCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.crimsonBorder,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timerLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  activeChip: {
    backgroundColor: colors.crimsonSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  activeChipText: {
    color: colors.crimsonDark,
    fontSize: 10,
    fontWeight: '800',
  },
  timerDigits: {
    fontSize: 40,
    fontWeight: '900',
    color: colors.crimsonDark,
    marginVertical: 6,
    fontVariant: ['tabular-nums'],
  },
  reminderText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  timerActions: {
    marginTop: 12,
  },
  startTimerBtn: {
    backgroundColor: colors.navy,
    paddingVertical: 12,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stopTimerBtn: {
    backgroundColor: colors.crimsonSoft,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.crimsonBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
  gpsCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  gpsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.navy,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.navySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  refreshText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.navy,
  },
  coordsText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginTop: 6,
  },
  coordsSub: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  nearestCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: '#6EE7B7',
  },
  nearestEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.emerald,
    textTransform: 'uppercase',
  },
  nearestName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginTop: 6,
  },
  nearestMeta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: 12,
  },
  quickBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  halfBtnText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
  outlineBtn: {
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.navy,
  },
});
