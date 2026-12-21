import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALL_DISTRICTS } from '../data/seed';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useStore } from '../services/store';
import { callPhoneNumber } from '../services/geo';
import { Card } from '../components/Card';

interface Props {
  onContinueGuest: () => void;
  onAuthSuccess?: () => void;
  onSignedOut?: () => void;
}

export const UserAuthScreen: React.FC<Props> = ({
  onContinueGuest,
  onAuthSuccess,
  onSignedOut,
}) => {
  const { t } = useI18n();
  const {
    activeUser,
    sessionRemovedNotice,
    clearSessionRemovedNotice,
    loginUser,
    registerUser,
    updateUserProfile,
    logoutUser,
    rescueRequests,
    sightings,
    emergencyReports,
  } = useStore();

  // Auth form state
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [district, setDistrict] = useState('Pune');
  const [emgName, setEmgName] = useState('');
  const [emgPhone, setEmgPhone] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Profile editing state
  const [editing, setEditing] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [activityTab, setActivityTab] = useState<'rescues' | 'sightings' | 'emergencies'>('rescues');

  useEffect(() => {
    if (activeUser) {
      setFullName(activeUser.fullName);
      setEmail(activeUser.email || '');
      setDistrict(activeUser.district);
      setEmgName(activeUser.emergencyContactName || '');
      setEmgPhone(activeUser.emergencyContactPhone || '');
      setEditing(false);
    }
  }, [activeUser]);

  const handleLogin = async () => {
    setErrorMsg(null);
    clearSessionRemovedNotice();
    if (!phone.trim() || !pin.trim()) {
      setErrorMsg(t.requiredField);
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await loginUser(phone, pin);
      if (!res.ok) {
        if (res.error === 'cloud_error' && res.message) {
          setErrorMsg(`${t.userAuthCloudError} ${res.message}`);
        } else {
          setErrorMsg(t.userInvalidCreds);
        }
      } else {
        setPin('');
        onAuthSuccess?.();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignup = async () => {
    setErrorMsg(null);
    clearSessionRemovedNotice();
    if (!fullName.trim() || !phone.trim() || !pin.trim()) {
      setErrorMsg(t.requiredField);
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await registerUser({
        fullName,
        phone,
        email,
        district,
        emergencyContactName: emgName,
        emergencyContactPhone: emgPhone,
        pin,
      });
      if (!res.ok) {
        if (res.error === 'invalid_phone') setErrorMsg(t.userInvalidPhone);
        else if (res.error === 'pin_short') setErrorMsg(t.userPinTooShort);
        else if (res.error === 'phone_exists') setErrorMsg(t.userPhoneExists);
        else if (res.error === 'email_confirm_required') setErrorMsg(t.userConfirmEmailHint);
        else if (res.error === 'cloud_error') {
          setErrorMsg(`${t.userAuthCloudError} ${res.message || ''}`);
        }
      } else {
        setPin('');
        onAuthSuccess?.();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveProfile = () => {
    if (!fullName.trim()) return;
    updateUserProfile({
      fullName,
      email,
      district,
      emergencyContactName: emgName,
      emergencyContactPhone: emgPhone,
    });
    setEditing(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3500);
  };

  // SIGNED-IN VIEW
  if (activeUser) {
    const initials = activeUser.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('');

    const myRescues = rescueRequests.filter((r) => r.userId === activeUser.id);
    const mySightings = sightings.filter((s) => s.userId === activeUser.id);
    const myEmergencies = emergencyReports.filter((e) => e.userId === activeUser.id);

    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Card style={{ gap: 12 }}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials || 'U'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>{activeUser.fullName}</Text>
              <Text style={styles.profileMeta}>
                {activeUser.phone} • {activeUser.district}
              </Text>
              <Text style={styles.profileSub}>
                {t.userMemberSince}: {new Date(activeUser.createdAt).toLocaleDateString()}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                logoutUser();
                onSignedOut?.();
              }}
              style={styles.logoutBtn}
            >
              <Ionicons name="log-out-outline" size={16} color={colors.crimsonDark} />
              <Text style={styles.logoutText}>{t.logoutBtn}</Text>
            </Pressable>
          </View>

          {activeUser.emergencyContactPhone ? (
            <Pressable
              onPress={() => callPhoneNumber(activeUser.emergencyContactPhone || '')}
              style={styles.emgCallBtn}
            >
              <Ionicons name="call" size={18} color={colors.white} />
              <Text style={styles.btnText}>
                {t.userCallEmergencyContact}:{' '}
                {activeUser.emergencyContactName || activeUser.emergencyContactPhone}
              </Text>
            </Pressable>
          ) : null}

          {savedToast ? (
            <View style={styles.savedBanner}>
              <Ionicons name="checkmark-circle" size={16} color="#065F46" />
              <Text style={styles.savedText}>{t.userProfileSaved}</Text>
            </View>
          ) : null}

          {!editing ? (
            <Pressable onPress={() => setEditing(true)} style={styles.outlineBtn}>
              <Ionicons name="create-outline" size={16} color={colors.navy} />
              <Text style={styles.outlineBtnText}>{t.userEditProfile}</Text>
            </Pressable>
          ) : (
            <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
              <Text style={styles.inputLbl}>{t.userFullNameLabel}</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                style={styles.input}
                placeholderTextColor={colors.textMuted}
              />

              <Text style={styles.inputLbl}>{t.userEmailLabel}</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.input}
                placeholderTextColor={colors.textMuted}
              />

              <Text style={styles.inputLbl}>{t.districtLabel}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {ALL_DISTRICTS.map((d) => (
                  <Pressable
                    key={d}
                    onPress={() => setDistrict(d)}
                    style={[styles.distChip, district === d && styles.distChipActive]}
                  >
                    <Text style={[styles.distText, district === d && { color: colors.white }]}>
                      {d}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={styles.inputLbl}>{t.userEmergencyContactName}</Text>
              <TextInput
                value={emgName}
                onChangeText={setEmgName}
                style={styles.input}
                placeholderTextColor={colors.textMuted}
              />

              <Text style={styles.inputLbl}>{t.userEmergencyContactPhone}</Text>
              <TextInput
                value={emgPhone}
                onChangeText={setEmgPhone}
                keyboardType="phone-pad"
                style={styles.input}
                placeholderTextColor={colors.textMuted}
              />

              <View style={styles.rowBtns}>
                <Pressable onPress={() => setEditing(false)} style={styles.cancelBtn}>
                  <Text style={styles.cancelText}>{t.cancel}</Text>
                </Pressable>
                <Pressable onPress={handleSaveProfile} style={styles.saveBtn}>
                  <Text style={styles.btnText}>{t.save}</Text>
                </Pressable>
              </View>
            </View>
          )}
        </Card>

        {/* My Activity */}
        <Text style={styles.sectionTitle}>{t.userMyActivity}</Text>
        <View style={styles.tabRow}>
          {[
            { key: 'rescues', label: `${t.userMyRescues} (${myRescues.length})` },
            { key: 'sightings', label: `${t.userMySightings} (${mySightings.length})` },
            { key: 'emergencies', label: `${t.userMyEmergencies} (${myEmergencies.length})` },
          ].map((item) => {
            const active = activityTab === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setActivityTab(item.key as 'rescues' | 'sightings' | 'emergencies')}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]} numberOfLines={1}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {activityTab === 'rescues' ? (
          myRescues.length === 0 ? (
            <Card>
              <Text style={styles.emptyText}>{t.userNoActivity}</Text>
            </Card>
          ) : (
            myRescues.map((r) => (
              <Card key={r.id} style={{ gap: 4 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.boldText}>{r.locationLabel}</Text>
                  <Text style={styles.badgeText}>{r.status.toUpperCase()}</Text>
                </View>
                <Text style={styles.metaSmall}>
                  {r.district} • {new Date(r.createdAt).toLocaleString()}
                </Text>
              </Card>
            ))
          )
        ) : null}

        {activityTab === 'sightings' ? (
          mySightings.length === 0 ? (
            <Card>
              <Text style={styles.emptyText}>{t.userNoActivity}</Text>
            </Card>
          ) : (
            mySightings.map((s) => (
              <Card key={s.id} style={{ gap: 4 }}>
                <Text style={styles.boldText}>{s.speciesHint}</Text>
                <Text style={styles.metaSmall}>
                  {s.locationLabel} ({s.district}) • {new Date(s.sightedAt).toLocaleDateString()}
                </Text>
              </Card>
            ))
          )
        ) : null}

        {activityTab === 'emergencies' ? (
          myEmergencies.length === 0 ? (
            <Card>
              <Text style={styles.emptyText}>{t.userNoActivity}</Text>
            </Card>
          ) : (
            myEmergencies.map((e) => (
              <Card key={e.id} style={{ gap: 4 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.boldText}>
                    {e.called112 ? '112 Called' : 'SOS Alert'} • {e.district}
                  </Text>
                  <Text style={[styles.badgeText, { color: e.resolved ? colors.emerald : colors.crimsonDark }]}>
                    {e.resolved ? t.resolvedLabel : t.openLabel}
                  </Text>
                </View>
                <Text style={styles.metaSmall}>{new Date(e.createdAt).toLocaleString()}</Text>
              </Card>
            ))
          )
        ) : null}
      </ScrollView>
    );
  }

  // SIGNED-OUT VIEW (Login / Create Account)
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Safety notice: login is strictly optional */}
      {sessionRemovedNotice ? (
        <View style={styles.deletedBanner}>
          <Ionicons name="alert-circle" size={20} color={colors.crimsonDark} />
          <Text style={styles.deletedBannerText}>{t.userSessionDeletedMsg}</Text>
        </View>
      ) : null}

      <View style={styles.guestNotice}>
        <Ionicons name="shield-checkmark" size={20} color={colors.tealDark} />
        <Text style={styles.guestNoticeText}>{t.userGuestNotice}</Text>
      </View>

      {/* Mode toggle */}
      <View style={styles.tabRow}>
        <Pressable
          onPress={() => {
            setMode('login');
            setErrorMsg(null);
          }}
          style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
        >
          <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
            {t.userSignIn}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setMode('signup');
            setErrorMsg(null);
          }}
          style={[styles.tabBtn, mode === 'signup' && styles.tabBtnActive]}
        >
          <Text style={[styles.tabText, mode === 'signup' && styles.tabTextActive]}>
            {t.userSignUp}
          </Text>
        </Pressable>
      </View>

      <Card style={{ gap: 10 }}>
        <View style={styles.iconCircle}>
          <Ionicons name={mode === 'login' ? 'person' : 'person-add'} size={24} color={colors.navy} />
        </View>
        <Text style={styles.heading}>
          {mode === 'login' ? t.userSignIn : t.userSignUp}
        </Text>

        {mode === 'signup' ? (
          <>
            <Text style={styles.inputLbl}>{t.userFullNameLabel} *</Text>
            <TextInput
              value={fullName}
              onChangeText={(v) => {
                setFullName(v);
                setErrorMsg(null);
              }}
              placeholder="e.g., Priya Patil"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
          </>
        ) : null}

        <Text style={styles.inputLbl}>
          {mode === 'login' ? t.userLoginIdLabel : t.userPhoneLabel} *
        </Text>
        <TextInput
          value={phone}
          onChangeText={(v) => {
            setPhone(v);
            setErrorMsg(null);
          }}
          keyboardType={mode === 'login' ? 'email-address' : 'phone-pad'}
          autoCapitalize="none"
          placeholder={mode === 'login' ? t.userLoginIdPlaceholder : '10-digit mobile number'}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />

        {mode === 'signup' ? (
          <>
            <Text style={styles.inputLbl}>{t.userEmailLabel}</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="name@example.com"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />

            <Text style={styles.inputLbl}>{t.districtLabel}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {ALL_DISTRICTS.map((d) => (
                <Pressable
                  key={d}
                  onPress={() => setDistrict(d)}
                  style={[styles.distChip, district === d && styles.distChipActive]}
                >
                  <Text style={[styles.distText, district === d && { color: colors.white }]}>
                    {d}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.inputLbl}>{t.userEmergencyContactName}</Text>
            <TextInput
              value={emgName}
              onChangeText={setEmgName}
              placeholder="Family / friend name"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />

            <Text style={styles.inputLbl}>{t.userEmergencyContactPhone}</Text>
            <TextInput
              value={emgPhone}
              onChangeText={setEmgPhone}
              keyboardType="phone-pad"
              placeholder="10-digit mobile number"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
          </>
        ) : null}

        <Text style={styles.inputLbl}>{t.userPinLabel} *</Text>
        <TextInput
          value={pin}
          onChangeText={(v) => {
            setPin(v);
            setErrorMsg(null);
          }}
          secureTextEntry
          placeholder="••••"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />

        {errorMsg ? <Text style={styles.errText}>{errorMsg}</Text> : null}

        <Pressable
          onPress={mode === 'login' ? handleLogin : handleSignup}
          disabled={isSubmitting}
          style={[styles.primaryBtn, isSubmitting && { opacity: 0.7 }]}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Ionicons name={mode === 'login' ? 'log-in' : 'checkmark-circle'} size={18} color={colors.white} />
          )}
          <Text style={styles.btnText}>{mode === 'login' ? t.userSignIn : t.userSignUp}</Text>
        </Pressable>

        <Pressable onPress={onContinueGuest} style={styles.outlineBtn}>
          <Text style={styles.outlineBtnText}>{t.userContinueGuest}</Text>
        </Pressable>

        {mode === 'login' ? (
          <View style={styles.hintBox}>
            <Ionicons name="information-circle" size={16} color={colors.navy} />
            <Text style={styles.hintText}>{t.userDemoHint}</Text>
          </View>
        ) : null}
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: 12, paddingBottom: 110 },
  guestNotice: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.tealSoft,
    borderWidth: 1,
    borderColor: '#5EEAD4',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  deletedBanner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.crimsonSoft,
    borderWidth: 1,
    borderColor: colors.crimsonBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  deletedBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.crimsonDark,
    lineHeight: 18,
  },
  guestNoticeText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.tealDark, lineHeight: 18 },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: 3,
    gap: 4,
  },
  tabBtn: { flex: 1, paddingVertical: 9, paddingHorizontal: 6, borderRadius: radius.sm, alignItems: 'center' },
  tabBtnActive: { backgroundColor: colors.surface },
  tabText: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted },
  tabTextActive: { color: colors.navy, fontWeight: '800' },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.navySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontSize: 20, fontWeight: '900', color: colors.navy },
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
  distChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  distChipActive: { backgroundColor: colors.navy },
  distText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  errText: { fontSize: 12.5, fontWeight: '700', color: colors.crimsonDark },
  primaryBtn: {
    backgroundColor: colors.navy,
    borderRadius: radius.md,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  btnText: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  outlineBtn: {
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surface,
  },
  outlineBtnText: { fontSize: 13, fontWeight: '800', color: colors.navy },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.navySoft,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  hintText: { flex: 1, fontSize: 12, fontWeight: '600', color: colors.navy },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontSize: 18, fontWeight: '900' },
  profileName: { fontSize: 17, fontWeight: '900', color: colors.text },
  profileMeta: { fontSize: 12.5, color: colors.textSecondary, marginTop: 1 },
  profileSub: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.crimsonSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  logoutText: { fontSize: 11.5, fontWeight: '800', color: colors.crimsonDark },
  emgCallBtn: {
    backgroundColor: colors.tealDark,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.emeraldSoft,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  savedText: { fontSize: 12, fontWeight: '700', color: '#065F46' },
  rowBtns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
  },
  cancelText: { fontWeight: '800', color: colors.textSecondary },
  saveBtn: {
    flex: 2,
    paddingVertical: 11,
    borderRadius: radius.md,
    backgroundColor: colors.navy,
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.navy, marginTop: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  boldText: { fontSize: 13.5, fontWeight: '800', color: colors.text, flex: 1 },
  badgeText: { fontSize: 11, fontWeight: '800', color: colors.tealDark },
  metaSmall: { fontSize: 12, color: colors.textSecondary },
  emptyText: { textAlign: 'center', color: colors.textMuted, fontSize: 13 },
});
