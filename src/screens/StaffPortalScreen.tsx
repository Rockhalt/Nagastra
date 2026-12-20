import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useStore } from '../services/store';
import { formatRelativeTime } from '../services/storage';
import { Card } from '../components/Card';
import { StatusBadge } from '../components/StatusBadge';

/**
 * Mirrors flowchart right-side column:
 *   Hospital Staff Login -> Daily Reminder to Staff -> Staff Dashboard ->
 *   Select ASV Category -> Update Availability (Available / Unavailable) ->
 *   Save Status + Staff ID + Timestamp
 */
export const StaffPortalScreen: React.FC = () => {
  const { t, loc } = useI18n();
  const { activeStaff, loginStaff, logoutStaff, hospitals, asvCategories, updateHospitalAsv } =
    useStore();

  const [staffCode, setStaffCode] = useState('HOSP-PN-01');
  const [pin, setPin] = useState('');
  const [loginError, setLoginError] = useState(false);

  const [selectedCategoryId, setSelectedCategoryId] = useState('polyvalent_asv');
  const [vialsText, setVialsText] = useState('25');
  const [notes, setNotes] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  if (!activeStaff) {
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Card style={{ gap: 12 }}>
          <View style={styles.iconCircle}>
            <Ionicons name="business" size={26} color={colors.tealDark} />
          </View>
          <Text style={styles.heading}>{t.staffTitle}</Text>
          <Text style={styles.sub}>{t.staffLoginPrompt}</Text>

          <Text style={styles.inputLbl}>{t.staffCodeLabel}</Text>
          <TextInput
            value={staffCode}
            onChangeText={(v) => {
              setStaffCode(v);
              setLoginError(false);
            }}
            autoCapitalize="characters"
            placeholder="HOSP-PN-01"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />

          <Text style={styles.inputLbl}>{t.pinLabel}</Text>
          <TextInput
            value={pin}
            onChangeText={(v) => {
              setPin(v);
              setLoginError(false);
            }}
            secureTextEntry
            keyboardType="number-pad"
            placeholder="1234"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />

          {loginError ? <Text style={styles.errText}>{t.invalidCreds}</Text> : null}

          <Pressable
            onPress={() => {
              const ok = loginStaff(staffCode, pin);
              if (!ok) setLoginError(true);
            }}
            style={styles.loginBtn}
          >
            <Ionicons name="log-in" size={18} color={colors.white} />
            <Text style={styles.btnText}>{t.loginBtn}</Text>
          </Pressable>

          <View style={styles.hintBox}>
            <Ionicons name="information-circle" size={16} color={colors.navy} />
            <Text style={styles.hintText}>{t.demoCredsHint}</Text>
          </View>
        </Card>
      </ScrollView>
    );
  }

  const hospital = hospitals.find((h) => h.id === activeStaff.hospitalId);

  const handleUpdate = (status: 'available' | 'unavailable') => {
    if (!hospital) return;
    const parsedVials = status === 'unavailable' ? 0 : Math.max(0, parseInt(vialsText, 10) || 0);
    updateHospitalAsv({
      hospitalId: hospital.id,
      categoryId: selectedCategoryId,
      status,
      vialsCount: parsedVials,
      updatedById: activeStaff.staffCode,
      updatedByName: activeStaff.fullName,
      verificationSource: 'hospital_self_update',
      notes: notes.trim() || `Self-updated via Staff Portal by ${activeStaff.staffCode}`,
    });
    setNotes('');
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 4000);
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Daily Reminder Banner */}
      <View style={styles.reminderBanner}>
        <Ionicons name="notifications" size={20} color="#92400E" />
        <View style={{ flex: 1 }}>
          <Text style={styles.reminderTitle}>{t.dailyReminderTitle}</Text>
          <Text style={styles.reminderBody}>{t.dailyReminderBody}</Text>
        </View>
      </View>

      {/* Signed-in staff + Hospital summary */}
      <Card style={{ gap: 8 }}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.staffName}>{activeStaff.fullName}</Text>
            <Text style={styles.staffMeta}>
              {activeStaff.role} • {activeStaff.staffCode}
            </Text>
          </View>
          <Pressable onPress={logoutStaff} style={styles.logoutBtn}>
            <Text style={styles.logoutText}>{t.logoutBtn}</Text>
          </Pressable>
        </View>

        {hospital ? (
          <View style={styles.hospBox}>
            <Text style={styles.hospLbl}>{t.yourHospital}</Text>
            <Text style={styles.hospName}>{hospital.name}</Text>
            <View style={[styles.rowBetween, { marginTop: 6 }]}>
              <StatusBadge status={hospital.asvStatus} compact />
              <Text style={styles.metaSmall}>
                {t.lastConfirmed}:{' '}
                {formatRelativeTime(hospital.lastConfirmedAt, {
                  justNow: t.justNow,
                  minutesAgo: t.minutesAgo,
                  hoursAgo: t.hoursAgo,
                  daysAgo: t.daysAgo,
                  neverConfirmed: t.neverConfirmed,
                })}
              </Text>
            </View>
          </View>
        ) : null}
      </Card>

      {/* Select ASV Category & Update */}
      <Card style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>{t.selectAsvCategory}</Text>
        <View style={{ gap: 8 }}>
          {asvCategories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategoryId(cat.id)}
                style={[styles.catOption, active && styles.catOptionActive]}
              >
                <Ionicons
                  name={active ? 'radio-button-on' : 'radio-button-off'}
                  size={18}
                  color={active ? colors.tealDark : colors.slate}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.catName, active && { color: colors.navy }]}>
                    {loc(cat.name)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.inputLbl}>{t.vialsCountLabel}</Text>
        <TextInput
          value={vialsText}
          onChangeText={setVialsText}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />

        <Text style={styles.inputLbl}>{t.updateNotesLabel}</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="e.g., Fresh batch received from State Drug Store"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />

        <View style={styles.btnRow}>
          <Pressable
            onPress={() => handleUpdate('available')}
            style={[styles.saveBtn, { backgroundColor: colors.emerald }]}
          >
            <Ionicons name="checkmark-circle" size={18} color={colors.white} />
            <Text style={styles.btnText}>{t.markAvailableBtn}</Text>
          </Pressable>
          <Pressable
            onPress={() => handleUpdate('unavailable')}
            style={[styles.saveBtn, { backgroundColor: colors.crimson }]}
          >
            <Ionicons name="close-circle" size={18} color={colors.white} />
            <Text style={styles.btnText}>{t.markUnavailableBtn}</Text>
          </Pressable>
        </View>

        {savedBanner ? (
          <View style={styles.savedBox}>
            <Ionicons name="checkmark-circle" size={16} color="#065F46" />
            <Text style={styles.savedText}>{t.updateSavedMsg}</Text>
          </View>
        ) : null}
      </Card>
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
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontSize: 20, fontWeight: '900', color: colors.navy },
  sub: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  inputLbl: { fontSize: 12, fontWeight: '800', color: colors.navy, marginTop: 2 },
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
    backgroundColor: colors.tealDark,
    borderRadius: radius.md,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  btnText: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.navySoft,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  hintText: { flex: 1, fontSize: 11.5, color: colors.navy, fontWeight: '600' },
  reminderBanner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  reminderTitle: { fontSize: 13, fontWeight: '800', color: '#92400E' },
  reminderBody: { fontSize: 12, color: '#78350F', marginTop: 2, lineHeight: 17 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  staffName: { fontSize: 16, fontWeight: '900', color: colors.text },
  staffMeta: { fontSize: 12, color: colors.textMuted },
  logoutBtn: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  logoutText: { fontSize: 12, fontWeight: '700', color: colors.navy },
  hospBox: {
    backgroundColor: colors.surfaceAlt,
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: 4,
  },
  hospLbl: { fontSize: 10.5, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase' },
  hospName: { fontSize: 15, fontWeight: '800', color: colors.navy, marginTop: 2 },
  metaSmall: { fontSize: 11.5, color: colors.textSecondary },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.navy },
  catOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  catOptionActive: { borderColor: colors.tealDark, backgroundColor: colors.tealSoft },
  catName: { fontSize: 13.5, fontWeight: '700', color: colors.textSecondary },
  btnRow: { gap: 8, marginTop: 4 },
  saveBtn: {
    paddingVertical: 13,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  savedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.emeraldSoft,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  savedText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#065F46' },
});
