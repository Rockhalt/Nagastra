import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALL_DISTRICTS } from '../data/seed';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useStore } from '../services/store';
import { formatRelativeTime } from '../services/storage';
import { Card } from '../components/Card';
import { StatusBadge } from '../components/StatusBadge';

type AdminTab = 'overview' | 'hospitals' | 'rescuers' | 'staff' | 'reports';

export const AdminPortalScreen: React.FC = () => {
  const { t, loc } = useI18n();
  const {
    isAdminAuthed,
    loginAdmin,
    logoutAdmin,
    hospitals,
    rescuers,
    hospitalStaff,
    asvCategories,
    emergencyReports,
    sightings,
    updateHistory,
    runOverdueCheck,
    updateHospitalAsv,
    addHospital,
    toggleHospitalVerified,
    toggleRescuerVerified,
    resolveEmergencyReport,
  } = useStore();

  const [pin, setPin] = useState('');
  const [loginError, setLoginError] = useState(false);
  const [tab, setTab] = useState<AdminTab>('overview');
  const [sweepMsg, setSweepMsg] = useState<string | null>(null);

  // Add hospital form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDistrict, setNewDistrict] = useState('Pune');
  const [newTaluka, setNewTaluka] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newOnGovt, setNewOnGovt] = useState(true);

  if (!isAdminAuthed) {
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Card style={{ gap: 12 }}>
          <View style={styles.iconCircle}>
            <Ionicons name="settings" size={26} color={colors.purple} />
          </View>
          <Text style={styles.heading}>{t.adminTitle}</Text>
          <Text style={styles.sub}>{t.adminLoginPrompt}</Text>

          <Text style={styles.inputLbl}>{t.adminPassLabel}</Text>
          <TextInput
            value={pin}
            onChangeText={(v) => {
              setPin(v);
              setLoginError(false);
            }}
            secureTextEntry
            keyboardType="number-pad"
            placeholder="2026"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          {loginError ? <Text style={styles.errText}>{t.invalidCreds}</Text> : null}

          <Pressable
            onPress={() => {
              if (!loginAdmin(pin)) setLoginError(true);
            }}
            style={styles.loginBtn}
          >
            <Ionicons name="lock-open" size={18} color={colors.white} />
            <Text style={styles.btnText}>{t.loginBtn}</Text>
          </Pressable>

          <View style={styles.hintBox}>
            <Ionicons name="information-circle" size={16} color={colors.purple} />
            <Text style={[styles.hintText, { color: colors.purple }]}>{t.adminDemoHint}</Text>
          </View>
        </Card>
      </ScrollView>
    );
  }

  const available = hospitals.filter((h) => h.asvStatus === 'available').length;
  const overdue = hospitals.filter((h) => h.asvStatus === 'verification_overdue').length;
  const unavail = hospitals.filter((h) => h.asvStatus === 'unavailable').length;
  const openEmergencies = emergencyReports.filter((r) => !r.resolved).length;

  const handleAddHospital = () => {
    if (!newName.trim() || !newPhone.trim() || !newAddress.trim()) {
      Alert.alert(t.appName, t.requiredField);
      return;
    }
    addHospital({
      name: newName,
      district: newDistrict,
      taluka: newTaluka,
      phone: newPhone,
      address: newAddress,
      facilityType: newOnGovt ? 'rural_hospital' : 'private_hospital',
      onGovernmentList: newOnGovt,
      hasIcuVentilator: false,
      updateModel: 'admin_verified',
    });
    setNewName('');
    setNewTaluka('');
    setNewPhone('');
    setNewAddress('');
    setShowAddForm(false);
  };

  const tabs: { key: AdminTab; label: string }[] = [
    { key: 'overview', label: t.adminTabOverview },
    { key: 'hospitals', label: t.adminTabHospitals },
    { key: 'rescuers', label: t.adminTabRescuers },
    { key: 'staff', label: t.adminTabStaff },
    { key: 'reports', label: t.adminTabReports },
  ];

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Top signed-in bar */}
      <View style={styles.rowBetween}>
        <Text style={styles.topTitle}>{t.adminTitle}</Text>
        <Pressable onPress={logoutAdmin} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>{t.logoutBtn}</Text>
        </Pressable>
      </View>

      {/* Scrollable Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {tabs.map((item) => {
          const active = tab === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setTab(item.key)}
              style={[styles.tabChip, active && styles.tabChipActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' ? (
        <View style={{ gap: 12 }}>
          <View style={styles.kpiGrid}>
            <View style={[styles.kpiCard, { backgroundColor: colors.emeraldSoft }]}>
              <Text style={[styles.kpiNum, { color: '#065F46' }]}>{available}</Text>
              <Text style={styles.kpiLbl}>{t.statusAvailable}</Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.amberSoft }]}>
              <Text style={[styles.kpiNum, { color: '#92400E' }]}>{overdue}</Text>
              <Text style={styles.kpiLbl}>{t.statusOverdue}</Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.crimsonSoft }]}>
              <Text style={[styles.kpiNum, { color: '#991B1B' }]}>{unavail}</Text>
              <Text style={styles.kpiLbl}>{t.statusUnavailable}</Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.purpleSoft }]}>
              <Text style={[styles.kpiNum, { color: colors.purple }]}>{openEmergencies}</Text>
              <Text style={styles.kpiLbl}>{t.openLabel} SOS</Text>
            </View>
          </View>

          <Pressable
            onPress={() => {
              const count = runOverdueCheck();
              setSweepMsg(`${t.overdueSweepDone} ${count}`);
              setTimeout(() => setSweepMsg(null), 4000);
            }}
            style={styles.sweepBtn}
          >
            <Ionicons name="time" size={18} color={colors.white} />
            <Text style={styles.btnText}>{t.runOverdueSweep}</Text>
          </Pressable>
          {sweepMsg ? (
            <View style={styles.infoBanner}>
              <Text style={styles.infoBannerText}>{sweepMsg}</Text>
            </View>
          ) : null}

          <Card style={{ gap: 6, backgroundColor: colors.navySoft, borderColor: '#BFDBFE' }}>
            <Text style={styles.sectionTitle}>{t.sourceNoteTitle}</Text>
            <Text style={styles.sub}>{t.sourceNoteBody}</Text>
          </Card>

          <Text style={styles.sectionTitle}>{t.auditLogTitle}</Text>
          {updateHistory.slice(0, 5).map((log) => (
            <Card key={log.id} style={{ gap: 4 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.boldText}>{log.hospitalName}</Text>
                <StatusBadge status={log.newStatus} compact />
              </View>
              <Text style={styles.metaText}>
                {log.updatedByName} ({log.updatedById}) •{' '}
                {formatRelativeTime(log.createdAt, {
                  justNow: t.justNow,
                  minutesAgo: t.minutesAgo,
                  hoursAgo: t.hoursAgo,
                  daysAgo: t.daysAgo,
                  neverConfirmed: t.neverConfirmed,
                })}
              </Text>
            </Card>
          ))}
        </View>
      ) : null}

      {/* TAB: HOSPITALS (DHO / Admin-verified updates + Add Hospital) */}
      {tab === 'hospitals' ? (
        <View style={{ gap: 10 }}>
          <Pressable onPress={() => setShowAddForm((v) => !v)} style={styles.addBtn}>
            <Ionicons name="add-circle" size={18} color={colors.white} />
            <Text style={styles.btnText}>{t.addHospitalBtn}</Text>
          </Pressable>

          {showAddForm ? (
            <Card style={{ gap: 8, borderColor: colors.purple }}>
              <Text style={styles.sectionTitle}>{t.addHospitalTitle}</Text>
              <TextInput
                value={newName}
                onChangeText={setNewName}
                placeholder={t.hospitalNameLabel}
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {ALL_DISTRICTS.map((d) => (
                  <Pressable
                    key={d}
                    onPress={() => setNewDistrict(d)}
                    style={[styles.miniChip, newDistrict === d && styles.miniChipActive]}
                  >
                    <Text style={[styles.miniChipText, newDistrict === d && { color: colors.white }]}>
                      {d}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <TextInput
                value={newTaluka}
                onChangeText={setNewTaluka}
                placeholder={t.talukaLabel}
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
              <TextInput
                value={newPhone}
                onChangeText={setNewPhone}
                placeholder={t.phoneLabel}
                keyboardType="phone-pad"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
              <TextInput
                value={newAddress}
                onChangeText={setNewAddress}
                placeholder={t.addressLabel}
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
              <Pressable
                onPress={() => setNewOnGovt((v) => !v)}
                style={styles.toggleRow}
              >
                <Ionicons
                  name={newOnGovt ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={colors.purple}
                />
                <Text style={styles.boldText}>{t.onGovtListToggle}</Text>
              </Pressable>
              <Pressable onPress={handleAddHospital} style={styles.loginBtn}>
                <Text style={styles.btnText}>{t.save}</Text>
              </Pressable>
            </Card>
          ) : null}

          {hospitals.map((h) => (
            <Card key={h.id} style={{ gap: 8 }}>
              <View style={styles.rowBetween}>
                <Text style={[styles.boldText, { flex: 1 }]}>{h.name}</Text>
                <StatusBadge status={h.asvStatus} compact />
              </View>
              <Text style={styles.metaText}>
                {h.district} • {h.onGovernmentList ? t.govtListBadge : t.nonGovtBadge} •{' '}
                {h.updateModel === 'self_update' ? t.updateModelSelf : t.updateModelAdmin}
              </Text>
              <Text style={styles.metaText}>
                {t.lastConfirmed}:{' '}
                {formatRelativeTime(h.lastConfirmedAt, {
                  justNow: t.justNow,
                  minutesAgo: t.minutesAgo,
                  hoursAgo: t.hoursAgo,
                  daysAgo: t.daysAgo,
                  neverConfirmed: t.neverConfirmed,
                })}
              </Text>

              {/* Admin phone-verified quick update buttons */}
              <View style={styles.actionRow}>
                <Pressable
                  onPress={() =>
                    updateHospitalAsv({
                      hospitalId: h.id,
                      categoryId: 'polyvalent_asv',
                      status: 'available',
                      vialsCount: h.vialsInStock && h.vialsInStock > 0 ? h.vialsInStock : 20,
                      updatedById: 'ADMIN-01',
                      updatedByName: 'Admin Phone Verification',
                      verificationSource: 'admin_verified',
                      notes: 'Verified by phone call via Admin Dashboard.',
                    })
                  }
                  style={[styles.smallBtn, { backgroundColor: colors.emerald }]}
                >
                  <Text style={styles.smallBtnText}>✓ {t.statusAvailable}</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    updateHospitalAsv({
                      hospitalId: h.id,
                      categoryId: 'polyvalent_asv',
                      status: 'unavailable',
                      vialsCount: 0,
                      updatedById: 'ADMIN-01',
                      updatedByName: 'Admin Phone Verification',
                      verificationSource: 'admin_verified',
                      notes: 'Stockout confirmed via phone call.',
                    })
                  }
                  style={[styles.smallBtn, { backgroundColor: colors.crimson }]}
                >
                  <Text style={styles.smallBtnText}>✕ {t.statusUnavailable}</Text>
                </Pressable>
                <Pressable
                  onPress={() => toggleHospitalVerified(h.id)}
                  style={[styles.smallBtn, { backgroundColor: colors.surfaceAlt }]}
                >
                  <Text style={[styles.smallBtnText, { color: colors.navy }]}>
                    {h.isVerified ? t.unverifyBtn : t.verifyBtn}
                  </Text>
                </Pressable>
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {/* TAB: RESCUERS */}
      {tab === 'rescuers' ? (
        <View style={{ gap: 10 }}>
          {rescuers.map((r) => (
            <Card key={r.id} style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.boldText}>{r.fullName}</Text>
                <Text style={styles.metaText}>
                  {r.taluka}, {r.district} • {r.certificationId} • {r.phone}
                </Text>
                <Text
                  style={[
                    styles.metaText,
                    {
                      fontWeight: '800',
                      color: r.isVerified ? colors.emerald : colors.amber,
                      marginTop: 2,
                    },
                  ]}
                >
                  {r.isVerified ? t.verifiedRescuer : 'Pending Verification'}
                </Text>
              </View>
              <Pressable
                onPress={() => toggleRescuerVerified(r.id)}
                style={[
                  styles.verifyToggle,
                  { backgroundColor: r.isVerified ? colors.crimsonSoft : colors.emerald },
                ]}
              >
                <Text
                  style={[
                    styles.smallBtnText,
                    { color: r.isVerified ? colors.crimsonDark : colors.white },
                  ]}
                >
                  {r.isVerified ? t.unverifyBtn : t.verifyBtn}
                </Text>
              </Pressable>
            </Card>
          ))}
        </View>
      ) : null}

      {/* TAB: STAFF & ASV CATEGORIES */}
      {tab === 'staff' ? (
        <View style={{ gap: 10 }}>
          <Text style={styles.sectionTitle}>{t.staffDirectoryTitle}</Text>
          {hospitalStaff.map((s) => {
            const hosp = hospitals.find((h) => h.id === s.hospitalId);
            return (
              <Card key={s.id} style={{ gap: 4 }}>
                <Text style={styles.boldText}>
                  {s.fullName} ({s.staffCode})
                </Text>
                <Text style={styles.metaText}>
                  {s.role} • {hosp?.name || s.hospitalId}
                </Text>
                <Text style={styles.metaText}>
                  Phone: {s.phone} • Daily Reminder: {s.dailyReminderEnabled ? 'ON' : 'OFF'}
                </Text>
              </Card>
            );
          })}

          <Text style={[styles.sectionTitle, { marginTop: 6 }]}>{t.asvCategoriesTitle}</Text>
          {asvCategories.map((cat) => (
            <Card key={cat.id} style={{ gap: 4 }}>
              <Text style={styles.boldText}>{loc(cat.name)}</Text>
              <Text style={styles.metaText}>{loc(cat.description)}</Text>
              <Text style={[styles.metaText, { color: colors.indigo, fontWeight: '700' }]}>
                Covers: {cat.coversSpeciesIds.join(', ')}
              </Text>
            </Card>
          ))}
        </View>
      ) : null}

      {/* TAB: REPORTS & AUDIT LOG */}
      {tab === 'reports' ? (
        <View style={{ gap: 10 }}>
          <Text style={styles.sectionTitle}>{t.emergencyReportsTitle}</Text>
          {emergencyReports.map((rep) => (
            <Card key={rep.id} style={{ gap: 6 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.boldText}>
                  {rep.called112 ? '112 Called' : 'Emergency Alert'} • {rep.district}
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: rep.resolved ? colors.emerald : colors.crimsonDark,
                  }}
                >
                  {rep.resolved ? t.resolvedLabel : t.openLabel}
                </Text>
              </View>
              <Text style={styles.metaText}>{rep.notes}</Text>
              <Text style={styles.metaText}>
                {new Date(rep.createdAt).toLocaleString()}
              </Text>
              {!rep.resolved ? (
                <Pressable
                  onPress={() => resolveEmergencyReport(rep.id)}
                  style={[styles.smallBtn, { backgroundColor: colors.navy, alignSelf: 'flex-start', paddingHorizontal: 14 }]}
                >
                  <Text style={styles.smallBtnText}>{t.markResolved}</Text>
                </Pressable>
              ) : null}
            </Card>
          ))}

          <Text style={[styles.sectionTitle, { marginTop: 6 }]}>
            {t.sightingReportsTitle} ({sightings.length})
          </Text>
          {sightings.map((s) => (
            <Card key={s.id} style={{ gap: 3 }}>
              <Text style={styles.boldText}>{s.speciesHint}</Text>
              <Text style={styles.metaText}>
                {s.locationLabel} ({s.district}) • {new Date(s.sightedAt).toLocaleDateString()}
              </Text>
            </Card>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: 12, paddingBottom: 110 },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.purpleSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontSize: 20, fontWeight: '900', color: colors.navy },
  topTitle: { fontSize: 17, fontWeight: '900', color: colors.navy },
  sub: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  inputLbl: { fontSize: 12, fontWeight: '800', color: colors.navy },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  errText: { fontSize: 12.5, fontWeight: '700', color: colors.crimsonDark },
  loginBtn: {
    backgroundColor: colors.purple,
    borderRadius: radius.md,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnText: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.purpleSoft,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  hintText: { flex: 1, fontSize: 12, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  logoutBtn: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  logoutText: { fontSize: 12, fontWeight: '700', color: colors.navy },
  tabChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  tabChipActive: { backgroundColor: colors.purple, borderColor: colors.purple },
  tabText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  tabTextActive: { color: colors.white },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpiCard: {
    width: '48.5%',
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: 'center',
  },
  kpiNum: { fontSize: 26, fontWeight: '900' },
  kpiLbl: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary, marginTop: 2 },
  sweepBtn: {
    backgroundColor: colors.amber,
    borderRadius: radius.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  infoBanner: {
    backgroundColor: colors.amberSoft,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  infoBannerText: { fontSize: 12.5, fontWeight: '700', color: '#92400E', textAlign: 'center' },
  addBtn: {
    backgroundColor: colors.navy,
    borderRadius: radius.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  miniChipActive: { backgroundColor: colors.purple },
  miniChipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.navy },
  boldText: { fontSize: 13.5, fontWeight: '800', color: colors.text },
  metaText: { fontSize: 12, color: colors.textSecondary, lineHeight: 17 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  smallBtn: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.sm },
  smallBtnText: { fontSize: 11.5, fontWeight: '800', color: colors.white },
  verifyToggle: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md },
});
