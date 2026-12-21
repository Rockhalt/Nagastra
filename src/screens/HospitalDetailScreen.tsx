import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useStore } from '../services/store';
import { callPhoneNumber, haversineKm, openMapNavigation } from '../services/geo';
import { formatRelativeTime } from '../services/storage';
import { Card } from '../components/Card';
import { StatusBadge } from '../components/StatusBadge';

interface Props {
  hospitalId: string;
}

export const HospitalDetailScreen: React.FC<Props> = ({ hospitalId }) => {
  const { t, loc } = useI18n();
  const { hospitals, asvCategories, updateHistory, coords } = useStore();

  const h = hospitals.find((item) => item.id === hospitalId);
  if (!h) {
    return (
      <View style={{ padding: 24 }}>
        <Text>{t.noHospitalsMatch}</Text>
      </View>
    );
  }

  const dist = haversineKm(coords.latitude, coords.longitude, h.latitude, h.longitude);
  const logs = updateHistory.filter((l) => l.hospitalId === h.id).slice(0, 8);

  const srcText =
    h.verificationSource === 'hospital_self_update'
      ? t.srcSelfUpdate
      : h.verificationSource === 'dho_nhm_list'
      ? t.srcDhoNhm
      : h.verificationSource === 'state_drug_store'
      ? t.srcStateDrugStore
      : t.srcAdminVerified;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <Card style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <StatusBadge status={h.asvStatus} />
          <Text style={styles.dist}>
            {dist.toFixed(1)} {t.kmAway}
          </Text>
        </View>
        <Text style={styles.name}>{h.name}</Text>
        <Text style={styles.address}>{h.address}</Text>

        {h.facilityType === 'clinic' ? (
          <View style={styles.clinicWarn}>
            <Ionicons name="alert-circle" size={18} color="#92400E" />
            <Text style={styles.clinicWarnText}>{t.clinicWarning}</Text>
          </View>
        ) : null}

        <View style={styles.metaGrid}>
          <View style={styles.metaCell}>
            <Text style={styles.metaLbl}>{t.lastConfirmed}</Text>
            <Text style={styles.metaVal}>
              {formatRelativeTime(h.lastConfirmedAt, {
                justNow: t.justNow,
                minutesAgo: t.minutesAgo,
                hoursAgo: t.hoursAgo,
                daysAgo: t.daysAgo,
                neverConfirmed: t.neverConfirmed,
              })}
            </Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaLbl}>{t.vials}</Text>
            <Text style={styles.metaVal}>{h.vialsInStock !== null ? h.vialsInStock : '—'}</Text>
          </View>
        </View>

        <View style={styles.sourceRow}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.tealDark} />
          <Text style={styles.sourceText}>
            {srcText} • {h.updateModel === 'self_update' ? t.updateModelSelf : t.updateModelAdmin}
          </Text>
        </View>

        {h.lastConfirmedBy ? (
          <Text style={styles.confirmedBy}>Confirmed by: {h.lastConfirmedBy}</Text>
        ) : null}

        {h.notes ? <Text style={styles.notes}>{h.notes}</Text> : null}

        <View style={styles.btnRow}>
          <Pressable
            onPress={() => callPhoneNumber(h.emergencyPhone || h.phone)}
            style={[styles.btn, { backgroundColor: colors.navy }]}
          >
            <Ionicons name="call" size={18} color={colors.white} />
            <Text style={styles.btnText}>
              {t.callHospital} ({h.phone})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => openMapNavigation(h.latitude, h.longitude, h.name)}
            style={[styles.btn, { backgroundColor: colors.tealDark }]}
          >
            <Ionicons name="navigate" size={18} color={colors.white} />
            <Text style={styles.btnText}>{t.navigate}</Text>
          </Pressable>
        </View>
      </Card>

      {/* ASV Category Breakdown */}
      <Text style={styles.sectionTitle}>{t.asvCategoryBreakdown}</Text>
      <View style={{ gap: 8 }}>
        {asvCategories.map((cat) => {
          const entry = h.categoryStock.find((c) => c.categoryId === cat.id);
          return (
            <Card key={cat.id} style={styles.catCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.catName}>{loc(cat.name)}</Text>
                <Text style={styles.catDesc}>{loc(cat.description)}</Text>
                {entry?.vialsCount !== null && entry?.vialsCount !== undefined ? (
                  <Text style={styles.catVials}>
                    {entry.vialsCount} {t.vials}
                  </Text>
                ) : null}
              </View>
              <StatusBadge status={entry?.status || 'not_reported'} compact />
            </Card>
          );
        })}
      </View>

      {/* Update History */}
      <Text style={styles.sectionTitle}>{t.updateHistoryTitle}</Text>
      <Card style={{ gap: 10 }}>
        {logs.length === 0 ? (
          <Text style={styles.emptyText}>{t.noHistory}</Text>
        ) : (
          logs.map((log) => (
            <View key={log.id} style={styles.logItem}>
              <View style={styles.rowBetween}>
                <StatusBadge status={log.newStatus} compact />
                <Text style={styles.logTime}>
                  {formatRelativeTime(log.createdAt, {
                    justNow: t.justNow,
                    minutesAgo: t.minutesAgo,
                    hoursAgo: t.hoursAgo,
                    daysAgo: t.daysAgo,
                    neverConfirmed: t.neverConfirmed,
                  })}
                </Text>
              </View>
              <Text style={styles.logBy}>
                {log.updatedByName} ({log.updatedById})
                {log.vialsCount !== null ? ` • ${log.vialsCount} ${t.vials}` : ''}
              </Text>
              {log.notes ? <Text style={styles.logNote}>{log.notes}</Text> : null}
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: 12, paddingBottom: 110 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dist: { fontSize: 13, fontWeight: '800', color: colors.navy },
  name: { fontSize: 20, fontWeight: '900', color: colors.text },
  address: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  metaGrid: { flexDirection: 'row', gap: 10, marginTop: 4 },
  metaCell: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  metaLbl: { fontSize: 11, color: colors.textMuted, fontWeight: '700' },
  metaVal: { fontSize: 17, color: colors.text, fontWeight: '900', marginTop: 2 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sourceText: { fontSize: 12.5, fontWeight: '700', color: colors.tealDark },
  confirmedBy: { fontSize: 12, color: colors.textSecondary },
  notes: {
    fontSize: 12.5,
    color: colors.textSecondary,
    backgroundColor: colors.surfaceAlt,
    padding: spacing.md,
    borderRadius: radius.md,
    lineHeight: 18,
  },
  clinicWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.amberSoft,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  clinicWarnText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#92400E',
    lineHeight: 18,
  },
  btnRow: { gap: 8, marginTop: 6 },
  btn: {
    paddingVertical: 12,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 4,
  },
  catCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  catName: { fontSize: 14, fontWeight: '800', color: colors.text },
  catDesc: { fontSize: 12, color: colors.textSecondary, marginTop: 2, lineHeight: 17 },
  catVials: { fontSize: 12, fontWeight: '800', color: colors.tealDark, marginTop: 4 },
  logItem: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 10,
    gap: 4,
  },
  logTime: { fontSize: 11, color: colors.textMuted },
  logBy: { fontSize: 12.5, fontWeight: '700', color: colors.text },
  logNote: { fontSize: 12, color: colors.textSecondary },
  emptyText: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
});
