import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALL_DISTRICTS } from '../data/seed';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useStore } from '../services/store';
import { callPhoneNumber, formatCoords, haversineKm } from '../services/geo';
import { formatRelativeTime } from '../services/storage';
import { Card } from '../components/Card';

interface Props {
  onOpenSighting: () => void;
}

export const RescueScreen: React.FC<Props> = ({ onOpenSighting }) => {
  const { t } = useI18n();
  const {
    rescuers,
    rescueRequests,
    coords,
    refreshLocation,
    isLocating,
    createRescueRequest,
    acceptRescueRequest,
    declineRescueRequestAndReroute,
    completeRescueRequest,
    activeUser,
  } = useStore();

  const [tab, setTab] = useState<'find' | 'requests'>('find');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [callerName, setCallerName] = useState(activeUser?.fullName || '');
  const [callerPhone, setCallerPhone] = useState(activeUser?.phone || '');
  const [locationLabel, setLocationLabel] = useState('');
  const [description, setDescription] = useState('');
  const [selectedRescuerId, setSelectedRescuerId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const nearbyRescuers = useMemo(() => {
    return rescuers
      .filter((r) => r.isVerified && (districtFilter === 'ALL' || r.district === districtFilter))
      .map((r) => ({
        rescuer: r,
        distance: haversineKm(coords.latitude, coords.longitude, r.latitude, r.longitude),
      }))
      .sort((a, b) => a.distance - b.distance);
  }, [rescuers, districtFilter, coords]);

  const handleSubmit = () => {
    if (!callerName.trim() || !callerPhone.trim() || !locationLabel.trim()) {
      Alert.alert(t.appName, t.requiredField);
      return;
    }
    createRescueRequest({
      callerName,
      callerPhone,
      district: districtFilter === 'ALL' ? 'Pune' : districtFilter,
      locationLabel,
      description,
      preferredRescuerId: selectedRescuerId || undefined,
    });
    setCallerName('');
    setCallerPhone('');
    setLocationLabel('');
    setDescription('');
    setSelectedRescuerId(null);
    setShowForm(false);
    setTab('requests');
  };

  const statusText = (s: string) => {
    switch (s) {
      case 'accepted':
        return t.reqStatusAccepted;
      case 'declined':
        return t.reqStatusDeclined;
      case 'en_route':
        return t.reqStatusEnRoute;
      case 'completed':
        return t.reqStatusCompleted;
      default:
        return t.reqStatusPending;
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Link to Snake Sighting */}
      <Pressable onPress={onOpenSighting} style={styles.sightingLink}>
        <Ionicons name="camera" size={18} color={colors.purple} />
        <Text style={styles.sightingLinkText}>{t.sightingTitle}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.purple} />
      </Pressable>

      {/* Tabs */}
      <View style={styles.tabRow}>
        <Pressable
          onPress={() => setTab('find')}
          style={[styles.tabBtn, tab === 'find' && styles.tabBtnActive]}
        >
          <Text style={[styles.tabText, tab === 'find' && styles.tabTextActive]}>
            {t.tabFindRescuers}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('requests')}
          style={[styles.tabBtn, tab === 'requests' && styles.tabBtnActive]}
        >
          <Text style={[styles.tabText, tab === 'requests' && styles.tabTextActive]}>
            {t.tabMyRequests} ({rescueRequests.length})
          </Text>
        </Pressable>
      </View>

      {tab === 'find' ? (
        <>
          {/* Request toggle button */}
          <Pressable
            onPress={() => setShowForm((v) => !v)}
            style={styles.requestToggle}
          >
            <Ionicons name="paper-plane" size={18} color={colors.white} />
            <Text style={styles.requestToggleText}>{t.shareLocationAndRequest}</Text>
          </Pressable>

          {showForm ? (
            <Card style={{ gap: 10, borderColor: colors.tealDark }}>
              <View style={styles.rowBetween}>
                <Text style={styles.formHeading}>{t.shareLocationAndRequest}</Text>
                <Pressable onPress={() => refreshLocation()} style={styles.gpsMini}>
                  <Ionicons name="locate" size={13} color={colors.navy} />
                  <Text style={styles.gpsMiniText}>{isLocating ? t.loading : formatCoords(coords)}</Text>
                </Pressable>
              </View>

              <TextInput
                value={callerName}
                onChangeText={setCallerName}
                placeholder={t.callerName}
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
              <TextInput
                value={callerPhone}
                onChangeText={setCallerPhone}
                placeholder={t.callerPhone}
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                style={styles.input}
              />
              <TextInput
                value={locationLabel}
                onChangeText={setLocationLabel}
                placeholder={t.locationDesc}
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder={t.rescueNotes}
                placeholderTextColor={colors.textMuted}
                multiline
                style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
              />

              <View style={styles.formBtns}>
                <Pressable onPress={() => setShowForm(false)} style={styles.cancelBtn}>
                  <Text style={styles.cancelText}>{t.cancel}</Text>
                </Pressable>
                <Pressable onPress={handleSubmit} style={styles.submitBtn}>
                  <Text style={styles.submitText}>{t.sendRequest}</Text>
                </Pressable>
              </View>
            </Card>
          ) : null}

          {/* District chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Pressable
              onPress={() => setDistrictFilter('ALL')}
              style={[styles.distChip, districtFilter === 'ALL' && styles.distChipActive]}
            >
              <Text style={[styles.distText, districtFilter === 'ALL' && styles.distTextActive]}>
                {t.allDistricts}
              </Text>
            </Pressable>
            {ALL_DISTRICTS.map((d) => (
              <Pressable
                key={d}
                onPress={() => setDistrictFilter(d)}
                style={[styles.distChip, districtFilter === d && styles.distChipActive]}
              >
                <Text style={[styles.distText, districtFilter === d && styles.distTextActive]}>
                  {d}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {nearbyRescuers.length === 0 ? (
            <Card>
              <Text style={{ textAlign: 'center', color: colors.textMuted }}>{t.noRescuersMatch}</Text>
            </Card>
          ) : (
            nearbyRescuers.map(({ rescuer: r, distance }) => (
              <Card key={r.id} style={{ gap: 8 }}>
                <View style={styles.rowBetween}>
                  <View style={styles.badgeRow}>
                    <View style={styles.verifiedChip}>
                      <Ionicons name="checkmark-circle" size={12} color={colors.tealDark} />
                      <Text style={styles.verifiedText}>{t.verifiedRescuer}</Text>
                    </View>
                    <View
                      style={[
                        styles.availChip,
                        { backgroundColor: r.isAvailable ? colors.emeraldSoft : colors.slateSoft },
                      ]}
                    >
                      <Text
                        style={[
                          styles.availText,
                          { color: r.isAvailable ? '#065F46' : colors.slate },
                        ]}
                      >
                        {r.isAvailable ? t.availableNow : t.busyNow}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.distTextNum}>
                    {distance.toFixed(1)} {t.kmAway}
                  </Text>
                </View>

                <Text style={styles.resName}>{r.fullName}</Text>
                <Text style={styles.resMeta}>
                  {r.taluka}, {r.district} • ID: {r.certificationId} • {r.completedRescues} {t.rescuesDone}
                </Text>

                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => callPhoneNumber(r.phone)}
                    style={[styles.halfBtn, { backgroundColor: colors.navy }]}
                  >
                    <Ionicons name="call" size={15} color={colors.white} />
                    <Text style={styles.halfBtnText}>{t.callHospital}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setSelectedRescuerId(r.id);
                      setShowForm(true);
                    }}
                    style={[styles.halfBtn, { backgroundColor: colors.tealDark }]}
                  >
                    <Ionicons name="send" size={15} color={colors.white} />
                    <Text style={styles.halfBtnText}>{t.sendRequest}</Text>
                  </Pressable>
                </View>
              </Card>
            ))
          )}
        </>
      ) : (
        <View style={{ gap: 10 }}>
          {rescueRequests.map((req) => {
            const assigned = rescuers.find((r) => r.id === req.assignedRescuerId);
            return (
              <Card key={req.id} style={{ gap: 8 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.reqTitle}>{req.callerName}</Text>
                  <Text style={styles.reqTime}>
                    {formatRelativeTime(req.updatedAt, {
                      justNow: t.justNow,
                      minutesAgo: t.minutesAgo,
                      hoursAgo: t.hoursAgo,
                      daysAgo: t.daysAgo,
                      neverConfirmed: t.neverConfirmed,
                    })}
                  </Text>
                </View>
                <Text style={styles.reqLoc}>{req.locationLabel}</Text>
                {req.description ? <Text style={styles.reqDesc}>{req.description}</Text> : null}

                <View style={styles.reqStatusBox}>
                  <Text style={styles.reqStatusText}>{statusText(req.status)}</Text>
                  <Text style={styles.reqAssigned}>
                    Assigned: {assigned ? `${assigned.fullName} (${assigned.district})` : 'No available rescuer'}
                  </Text>
                </View>

                {/* Matches Flowchart: Rescuer Accepts? Yes -> update status; No -> reroute next */}
                {req.status === 'pending' ? (
                  <View style={styles.actionRow}>
                    <Pressable
                      onPress={() => acceptRescueRequest(req.id)}
                      style={[styles.halfBtn, { backgroundColor: colors.emerald }]}
                    >
                      <Ionicons name="checkmark" size={16} color={colors.white} />
                      <Text style={styles.halfBtnText}>{t.simulateAccept}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => declineRescueRequestAndReroute(req.id)}
                      style={[styles.halfBtn, { backgroundColor: colors.amber }]}
                    >
                      <Ionicons name="swap-horizontal" size={16} color={colors.white} />
                      <Text style={styles.halfBtnText}>{t.simulateDecline}</Text>
                    </Pressable>
                  </View>
                ) : req.status === 'accepted' ? (
                  <Pressable
                    onPress={() => completeRescueRequest(req.id)}
                    style={[styles.halfBtn, { backgroundColor: colors.navy }]}
                  >
                    <Ionicons name="checkmark-done" size={16} color={colors.white} />
                    <Text style={styles.halfBtnText}>{t.markCompleted}</Text>
                  </Pressable>
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: 12, paddingBottom: 110 },
  sightingLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.purpleSoft,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  sightingLinkText: { flex: 1, fontSize: 13.5, fontWeight: '800', color: colors.purple },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: 3,
    gap: 4,
  },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, alignItems: 'center' },
  tabBtnActive: { backgroundColor: colors.surface },
  tabText: { fontSize: 12.5, fontWeight: '700', color: colors.textMuted },
  tabTextActive: { color: colors.navy, fontWeight: '800' },
  requestToggle: {
    backgroundColor: colors.tealDark,
    borderRadius: radius.lg,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  requestToggleText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  formHeading: { fontSize: 14, fontWeight: '800', color: colors.navy, flex: 1 },
  gpsMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.navySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  gpsMiniText: { fontSize: 10, fontWeight: '700', color: colors.navy },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  formBtns: { flexDirection: 'row', gap: 10 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
  },
  cancelText: { fontWeight: '800', color: colors.textSecondary },
  submitBtn: {
    flex: 2,
    paddingVertical: 11,
    borderRadius: radius.md,
    backgroundColor: colors.navy,
    alignItems: 'center',
  },
  submitText: { fontWeight: '800', color: colors.white },
  distChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  distChipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  distText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  distTextActive: { color: colors.white },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badgeRow: { flexDirection: 'row', gap: 6 },
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.tealSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  verifiedText: { fontSize: 11, fontWeight: '800', color: colors.tealDark },
  availChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  availText: { fontSize: 11, fontWeight: '800' },
  distTextNum: { fontSize: 12, fontWeight: '800', color: colors.navy },
  resName: { fontSize: 16, fontWeight: '800', color: colors.text },
  resMeta: { fontSize: 12, color: colors.textSecondary },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  halfBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  halfBtnText: { color: colors.white, fontSize: 12.5, fontWeight: '800' },
  reqTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  reqTime: { fontSize: 11, color: colors.textMuted },
  reqLoc: { fontSize: 13, fontWeight: '700', color: colors.navy },
  reqDesc: { fontSize: 12.5, color: colors.textSecondary },
  reqStatusBox: {
    backgroundColor: colors.surfaceAlt,
    padding: spacing.sm,
    borderRadius: radius.md,
    gap: 2,
  },
  reqStatusText: { fontSize: 12.5, fontWeight: '800', color: colors.tealDark },
  reqAssigned: { fontSize: 11.5, color: colors.textSecondary },
});
