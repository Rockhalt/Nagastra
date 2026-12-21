import React, { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RouteName } from '../types';
import { colors, radius, shadow, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useStore } from '../services/store';
import { formatRelativeTime } from '../services/storage';
import { Card } from '../components/Card';

interface Props {
  onNavigate: (route: RouteName) => void;
  onBiteMe: () => void;
}

export const HomeScreen: React.FC<Props> = React.memo(({ onNavigate, onBiteMe }) => {
  const { t } = useI18n();
  const {
    hospitals,
    rescuers,
    lastSyncedAt,
    openEmergencyModal,
    activeUser,
    isOnline,
    isSyncing,
    pendingSyncCount,
    supabaseEnabled,
    syncNow,
    refreshLocation,
  } = useStore();

  const { availableCount, overdueCount } = useMemo(() => {
    let avail = 0;
    let overdue = 0;
    for (const h of hospitals) {
      if (h.asvStatus === 'available') avail += 1;
      else if (h.asvStatus === 'verification_overdue') overdue += 1;
    }
    return { availableCount: avail, overdueCount: overdue };
  }, [hospitals]);
  const verifiedRescuerCount = useMemo(
    () => rescuers.filter((r) => r.isVerified).length,
    [rescuers]
  );

  const services: {
    route: RouteName | 'emergency';
    label: string;
    sub: string;
    icon: keyof typeof Ionicons.glyphMap;
    bg: string;
    fg: string;
  }[] = [
    {
      route: 'emergency',
      label: t.svcEmergency,
      sub: t.svcEmergencySub,
      icon: 'warning',
      bg: colors.crimsonSoft,
      fg: colors.crimsonDark,
    },
    {
      route: 'hospitals',
      label: t.svcHospitals,
      sub: t.svcHospitalsSub,
      icon: 'medkit',
      bg: colors.emeraldSoft,
      fg: '#065F46',
    },
    {
      route: 'first_aid',
      label: t.svcFirstAid,
      sub: t.svcFirstAidSub,
      icon: 'heart',
      bg: colors.tealSoft,
      fg: colors.tealDark,
    },
    {
      route: 'rescue',
      label: t.svcRescue,
      sub: t.svcRescueSub,
      icon: 'shield-checkmark',
      bg: colors.navySoft,
      fg: colors.navy,
    },
    {
      route: 'snake_identify',
      label: t.svcIdentify,
      sub: t.svcIdentifySub,
      icon: 'eye',
      bg: colors.indigoSoft,
      fg: colors.indigo,
    },
    {
      route: 'sighting',
      label: t.svcSighting,
      sub: t.svcSightingSub,
      icon: 'camera',
      bg: colors.purpleSoft,
      fg: colors.purple,
    },
  ];

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isSyncing}
          onRefresh={() => {
            syncNow();
            refreshLocation();
          }}
          tintColor={colors.navy}
          colors={[colors.navy]}
        />
      }
    >
      {/* Hero Emergency CTA */}
      <Pressable
        onPress={openEmergencyModal}
        style={({ pressed }) => [styles.heroCard, pressed && { opacity: 0.94 }]}
      >
        <View style={styles.heroIconWrap}>
          <Ionicons name="call" size={28} color={colors.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroTitle}>{t.call112}</Text>
          <Text style={styles.heroSub}>{t.emergencyBannerSub}</Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color="#FEE2E2" />
      </Pressable>

      {/* Prominent "Bite Me" button — 1-tap list of all nearby hospitals */}
      <Pressable
        onPress={onBiteMe}
        style={({ pressed }) => [styles.biteMeCard, pressed && { opacity: 0.92 }]}
        accessibilityRole="button"
        accessibilityLabel={t.biteMeBtn}
      >
        <View style={styles.biteMeIconWrap}>
          <Ionicons name="navigate-circle" size={28} color={colors.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.biteMeTitle}>{t.biteMeBtn}</Text>
          <Text style={styles.biteMeSub}>{t.biteMeSub}</Text>
        </View>
        <Ionicons name="arrow-forward-circle" size={26} color="#FFEDD5" />
      </Pressable>

      {/* Overdue >24h Transparency Alert */}
      {overdueCount > 0 ? (
        <Pressable onPress={() => onNavigate('hospitals')} style={styles.overdueBanner}>
          <Ionicons name="time" size={18} color="#92400E" />
          <Text style={styles.overdueText}>
            <Text style={{ fontWeight: '800' }}>{overdueCount}</Text> {t.overdueAlertBanner}
          </Text>
          <Ionicons name="chevron-forward" size={16} color="#92400E" />
        </Pressable>
      ) : null}

      {/* Core Service Grid (matching flowchart "Select Service") */}
      <Text style={styles.sectionTitle}>{t.selectService}</Text>
      <View style={styles.grid}>
        {services.map((svc) => (
          <Pressable
            key={svc.label}
            onPress={() => {
              if (svc.route === 'emergency') {
                openEmergencyModal();
              } else {
                onNavigate(svc.route);
              }
            }}
            style={({ pressed }) => [styles.gridCard, pressed && styles.pressed]}
          >
            <View style={[styles.svcIcon, { backgroundColor: svc.bg }]}>
              <Ionicons name={svc.icon} size={22} color={svc.fg} />
            </View>
            <Text style={styles.svcLabel}>{svc.label}</Text>
            <Text style={styles.svcSub}>{svc.sub}</Text>
          </Pressable>
        ))}
      </View>

      {/* Live Offline Snapshot */}
      <Card style={{ gap: 12 }}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardHeading}>{t.dataSummaryTitle}</Text>
          <Pressable
            onPress={() => syncNow()}
            style={({ pressed }) => [styles.syncBtn, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name={isSyncing ? 'sync' : 'refresh'} size={13} color={colors.navy} />
            <Text style={styles.syncBtnText}>
              {isSyncing ? t.netSyncing : t.netSyncNow}
            </Text>
          </Pressable>
        </View>
        <Text style={styles.syncMeta}>
          {isOnline ? t.netOnline : t.netOffline}
          {pendingSyncCount > 0 ? ` • ${pendingSyncCount} ${t.netPending}` : ''} •{' '}
          {t.netSyncedAt}:{' '}
          {formatRelativeTime(lastSyncedAt, {
            justNow: t.justNow,
            minutesAgo: t.minutesAgo,
            hoursAgo: t.hoursAgo,
            daysAgo: t.daysAgo,
            neverConfirmed: t.neverConfirmed,
          })}
        </Text>
        {!supabaseEnabled ? (
          <Text style={styles.cloudHint}>{t.netCloudReady}</Text>
        ) : null}
        <View style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: colors.emeraldSoft }]}>
            <Text style={[styles.statNum, { color: '#065F46' }]}>{availableCount}</Text>
            <Text style={styles.statLbl}>{t.statAvailableHospitals}</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.amberSoft }]}>
            <Text style={[styles.statNum, { color: '#92400E' }]}>{overdueCount}</Text>
            <Text style={styles.statLbl}>{t.statOverdueHospitals}</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.navySoft }]}>
            <Text style={[styles.statNum, { color: colors.navy }]}>{verifiedRescuerCount}</Text>
            <Text style={styles.statLbl}>{t.statVerifiedRescuers}</Text>
          </View>
        </View>
      </Card>

      {/* Citizen Account Card (Optional Sign In / Profile) */}
      <Pressable
        onPress={() => onNavigate('user_auth')}
        style={({ pressed }) => [styles.portalCard, pressed && styles.pressed]}
      >
        <View style={[styles.portalIcon, { backgroundColor: activeUser ? colors.emeraldSoft : colors.navySoft }]}>
          <Ionicons
            name={activeUser ? 'person-circle' : 'person-add'}
            size={22}
            color={activeUser ? '#065F46' : colors.navy}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.portalTitle}>
            {activeUser ? activeUser.fullName : t.userHomeCardTitle}
          </Text>
          <Text style={styles.portalSub}>
            {activeUser ? t.userHomeSignedInSub : t.userHomeCardSub}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.slate} />
      </Pressable>

      {/* Partner & Administration Portals */}
      <Text style={styles.sectionTitle}>{t.portalsTitle}</Text>
      <View style={styles.portalList}>
        <Pressable
          onPress={() => onNavigate('staff_portal')}
          style={({ pressed }) => [styles.portalCard, pressed && styles.pressed]}
        >
          <View style={[styles.portalIcon, { backgroundColor: colors.tealSoft }]}>
            <Ionicons name="business" size={20} color={colors.tealDark} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.portalTitle}>{t.staffPortalTitle}</Text>
            <Text style={styles.portalSub}>{t.staffPortalSub}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.slate} />
        </Pressable>

        <Pressable
          onPress={() => onNavigate('admin_portal')}
          style={({ pressed }) => [styles.portalCard, pressed && styles.pressed]}
        >
          <View style={[styles.portalIcon, { backgroundColor: colors.purpleSoft }]}>
            <Ionicons name="settings" size={20} color={colors.purple} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.portalTitle}>{t.adminPortalTitle}</Text>
            <Text style={styles.portalSub}>{t.adminPortalSub}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.slate} />
        </Pressable>
      </View>

      <Text style={styles.footerNote}>{t.cachedOfflineNote}</Text>
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: 14,
    paddingBottom: 110,
  },
  heroCard: {
    backgroundColor: colors.crimson,
    borderRadius: radius.xl,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    ...shadow.elevated,
  },
  heroIconWrap: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    color: colors.white,
    fontSize: 19,
    fontWeight: '900',
  },
  heroSub: {
    color: '#FEE2E2',
    fontSize: 12.5,
    marginTop: 3,
    lineHeight: 17,
  },
  biteMeCard: {
    backgroundColor: '#9A3412',
    borderRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: '#FB923C',
    ...shadow.elevated,
  },
  biteMeIconWrap: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  biteMeTitle: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  biteMeSub: {
    color: '#FFEDD5',
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  timerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  timerStripActive: {
    backgroundColor: colors.crimsonSoft,
    borderColor: colors.crimsonBorder,
  },
  timerStripTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.navy,
    fontVariant: ['tabular-nums'],
  },
  timerStripSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 1,
  },
  timerStripAction: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.crimsonDark,
    paddingHorizontal: 8,
  },
  overdueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  overdueText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    lineHeight: 17,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridCard: {
    width: '48.3%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  svcIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  svcLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
  },
  svcSub: {
    fontSize: 11.5,
    color: colors.textMuted,
    marginTop: 2,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.navy,
  },
  syncMeta: {
    fontSize: 11,
    color: colors.textMuted,
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.navySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  syncBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.navy,
  },
  cloudHint: {
    fontSize: 10.5,
    color: colors.tealDark,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statNum: {
    fontSize: 22,
    fontWeight: '900',
  },
  statLbl: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  portalList: {
    gap: 10,
  },
  portalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  portalIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  portalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
  },
  portalSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 1,
  },
  footerNote: {
    fontSize: 11.5,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  pressed: {
    opacity: 0.85,
  },
});
