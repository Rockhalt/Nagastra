import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RED_FLAG_ENTRIES } from '../data/firstAid';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useElapsedSeconds, useStore } from '../services/store';
import { callPhoneNumber, formatCoords, haversineKm } from '../services/geo';
import {
  BITE_SITE_LABELS,
  buildEmergencyMessage,
  sendEmergencySms,
  sendEmergencyWhatsApp,
  shareEmergencySummary,
} from '../services/share';
import { formatTimer } from './SOSButton';

export const DoctorSummaryCard: React.FC = React.memo(() => {
  const { t, lang, loc } = useI18n();
  const {
    activeUser,
    biteTimerStart,
    biteLog,
    clearBiteLog,
    coords,
    resolvedAddress,
    hospitals,
  } = useStore();
  const elapsedSeconds = useElapsedSeconds(biteTimerStart);

  const nearestAsv = useMemo(
    () =>
      hospitals
        .filter((h) => h.treatsSnakebite && h.asvStatus === 'available')
        .map((h) => ({
          hospital: h,
          distanceKm: haversineKm(coords.latitude, coords.longitude, h.latitude, h.longitude),
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm)[0],
    [hospitals, coords.latitude, coords.longitude]
  );

  const checkedEntries = biteLog.symptoms
    .map((rec) => {
      const def = RED_FLAG_ENTRIES.find((e) => e.id === rec.id);
      return def ? { ...def, notedAt: rec.notedAt } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const hasNeuro = checkedEntries.some((e) => e.system === 'neuro');
  const hasHemo = checkedEntries.some((e) => e.system === 'hemo');

  const emgPhone = activeUser?.emergencyContactPhone || undefined;

  const message = buildEmergencyMessage({
    lang,
    patientName: activeUser?.fullName,
    biteTimerStart,
    elapsedSeconds,
    biteSite: biteLog.biteSite,
    symptomLabels: checkedEntries.map((e) => loc(e.label)),
    coords,
    resolvedAddress,
    nearestHospital: nearestAsv || null,
    emergencyNotes: biteLog.notes,
  });

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <Ionicons name="clipboard" size={20} color={colors.white} />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>{t.doctorCardTitle}</Text>
            <Text style={styles.headerSub}>{t.doctorCardSub}</Text>
          </View>
        </View>
        {biteLog.biteSite || biteLog.symptoms.length > 0 || biteLog.notes ? (
          <Pressable onPress={clearBiteLog} style={styles.clearBtn}>
            <Text style={styles.clearText}>{t.clearBiteLog}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>
        {/* Bite Time & Elapsed */}
        <View style={styles.row2}>
          <View style={styles.statBox}>
            <Text style={styles.statLbl}>{t.exactBiteTime}</Text>
            <Text style={styles.statVal}>
              {biteTimerStart
                ? new Date(biteTimerStart).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '—'}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.crimsonSoft }]}>
            <Text style={styles.statLbl}>{t.elapsedLabel}</Text>
            <Text style={[styles.statVal, { color: colors.crimsonDark }]}>
              {formatTimer(elapsedSeconds)}
            </Text>
          </View>
        </View>

        {/* Patient & Bite Site */}
        {activeUser ? (
          <Text style={styles.metaLine}>
            <Text style={styles.metaKey}>Patient: </Text>
            {activeUser.fullName} ({activeUser.phone})
          </Text>
        ) : null}
        {biteLog.biteSite ? (
          <Text style={styles.metaLine}>
            <Text style={styles.metaKey}>{t.biteSiteLabel} </Text>
            {loc(BITE_SITE_LABELS[biteLog.biteSite])}
          </Text>
        ) : null}

        {/* Location */}
        <Text style={styles.metaLine}>
          <Text style={styles.metaKey}>{t.yourLocation}: </Text>
          {resolvedAddress ? `${resolvedAddress} • ` : ''}
          {formatCoords(coords)}
        </Text>

        {/* Symptoms with timestamps */}
        <View style={styles.symBox}>
          {checkedEntries.length === 0 ? (
            <Text style={styles.emptySym}>{t.noSymptomsChecked}</Text>
          ) : (
            checkedEntries.map((entry) => (
              <View key={entry.id} style={styles.symRow}>
                <Ionicons name="alert-circle" size={14} color={colors.crimsonDark} style={{ marginTop: 2 }} />
                <Text style={styles.symText}>
                  {loc(entry.label)}{' '}
                  <Text style={styles.symTime}>
                    ({new Date(entry.notedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                  </Text>
                </Text>
              </View>
            ))
          )}
        </View>

        {biteLog.notes.trim() ? (
          <Text style={styles.metaLine}>
            <Text style={styles.metaKey}>Notes: </Text>
            {biteLog.notes.trim()}
          </Text>
        ) : null}

        {/* Informational ER clues */}
        {hasNeuro ? (
          <View style={styles.clueNeuro}>
            <Ionicons name="pulse" size={15} color={colors.indigo} />
            <Text style={styles.clueNeuroText}>{t.clueNeuro}</Text>
          </View>
        ) : null}
        {hasHemo ? (
          <View style={styles.clueHemo}>
            <Ionicons name="water" size={15} color="#92400E" />
            <Text style={styles.clueHemoText}>{t.clueHemo}</Text>
          </View>
        ) : null}
        <Text style={styles.disclaimer}>{t.clueInformationalOnly}</Text>

        {/* One-tap Emergency Contact call (if saved) */}
        {emgPhone ? (
          <Pressable
            onPress={() => callPhoneNumber(emgPhone)}
            style={styles.emgContactBtn}
          >
            <Ionicons name="call" size={16} color={colors.navy} />
            <Text style={styles.emgContactText}>
              {t.userCallEmergencyContact}: {activeUser?.emergencyContactName || emgPhone}
            </Text>
          </Pressable>
        ) : null}

        {/* Share buttons: SMS (offline!), WhatsApp, More */}
        <Text style={styles.shareTitle}>{t.shareEmergencyTitle}</Text>
        <View style={styles.shareRow}>
          <Pressable
            onPress={() => sendEmergencySms(message, emgPhone)}
            style={[styles.shareBtn, { backgroundColor: colors.navy }]}
          >
            <Ionicons name="chatbox-ellipses" size={16} color={colors.white} />
            <Text style={styles.shareBtnText}>{t.shareSmsBtn}</Text>
          </Pressable>
          <Pressable
            onPress={() => sendEmergencyWhatsApp(message, emgPhone)}
            style={[styles.shareBtn, { backgroundColor: '#15803D' }]}
          >
            <Ionicons name="logo-whatsapp" size={16} color={colors.white} />
            <Text style={styles.shareBtnText}>{t.shareWhatsAppBtn}</Text>
          </Pressable>
          <Pressable
            onPress={() => shareEmergencySummary(message)}
            style={[styles.shareBtn, { backgroundColor: colors.tealDark, flex: 0.75 }]}
          >
            <Ionicons name="share-social" size={16} color={colors.white} />
            <Text style={styles.shareBtnText}>{t.shareMoreBtn}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.navy,
    backgroundColor: colors.surface,
  },
  header: {
    backgroundColor: colors.navy,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: { color: colors.white, fontSize: 15, fontWeight: '900' },
  headerSub: { color: '#CBD5E1', fontSize: 11, marginTop: 1 },
  clearBtn: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  clearText: { color: colors.white, fontSize: 10.5, fontWeight: '800' },
  body: { padding: spacing.md, gap: 9 },
  row2: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  statLbl: { fontSize: 10.5, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' },
  statVal: { fontSize: 20, fontWeight: '900', color: colors.navy, fontVariant: ['tabular-nums'], marginTop: 2 },
  metaLine: { fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 },
  metaKey: { fontWeight: '800', color: colors.text },
  symBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: 5,
  },
  emptySym: { fontSize: 12, color: colors.textMuted, fontStyle: 'italic' },
  symRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  symText: { flex: 1, fontSize: 12, color: colors.text, fontWeight: '700', lineHeight: 17 },
  symTime: { fontWeight: '600', color: colors.textMuted },
  clueNeuro: {
    flexDirection: 'row',
    gap: 7,
    backgroundColor: colors.indigoSoft,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  clueNeuroText: { flex: 1, fontSize: 12, fontWeight: '700', color: colors.indigo, lineHeight: 17 },
  clueHemo: {
    flexDirection: 'row',
    gap: 7,
    backgroundColor: colors.amberSoft,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  clueHemoText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#92400E', lineHeight: 17 },
  disclaimer: { fontSize: 10.5, color: colors.textMuted, fontStyle: 'italic' },
  emgContactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.navySoft,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  emgContactText: { fontSize: 12.5, fontWeight: '800', color: colors.navy },
  shareTitle: { fontSize: 12, fontWeight: '800', color: colors.navy, marginTop: 2 },
  shareRow: { flexDirection: 'row', gap: 7 },
  shareBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  shareBtnText: { color: colors.white, fontSize: 11.5, fontWeight: '800' },
});
