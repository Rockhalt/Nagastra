import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALL_DISTRICTS } from '../data/seed';
import { Hospital } from '../types';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useElapsedSeconds, useStore } from '../services/store';
import { callPhoneNumber, haversineKm, openMapNavigation } from '../services/geo';
import { formatRelativeTime } from '../services/storage';
import { Card } from '../components/Card';
import { StatusBadge } from '../components/StatusBadge';
import { formatTimer } from '../components/SOSButton';

interface Props {
  onSelectHospital: (hospitalId: string) => void;
  initialCategoryFilter?: string | null;
  onClearCategoryFilter?: () => void;
  biteMode?: boolean;
  onExitBiteMode?: () => void;
}

/**
 * Normalize Indian place names for forgiving search:
 * - Lowercases, strips punctuation & spaces
 * - Collapses double letters (e.g. "Nallasopara" / "Nalla Sopara" -> "nalasopara")
 * - Maps common alternate city/station names
 */
const SEARCH_ALIASES: Record<string, string> = {
  bombay: 'mumbai',
  aurangabad: 'sambhajinagar',
  chhatrapatisambhajinagar: 'sambhajinagar',
  chatrapatisambhajinagar: 'sambhajinagar',
  ahmednagar: 'ahilyanagar',
  ahmadnagar: 'ahilyanagar',
  osmanabad: 'dharashiv',
  dahanuroad: 'dahanu',
  cst: 'csmt',
  vt: 'csmt',
  borivli: 'borivali',
  kandivli: 'kandivali',
  bhayander: 'bhayandar',
};

const normalizeSearch = (raw: string): string => {
  let cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]/g, '')
    .replace(/([a-z])\1+/g, '$1');
  if (SEARCH_ALIASES[cleaned]) {
    return SEARCH_ALIASES[cleaned].replace(/([a-z])\1+/g, '$1');
  }
  for (const [alias, target] of Object.entries(SEARCH_ALIASES)) {
    if (alias.length >= 5 && cleaned.includes(alias)) {
      cleaned = cleaned.replace(alias, target.replace(/([a-z])\1+/g, '$1'));
    }
  }
  return cleaned;
};

const BiteTimerText: React.FC<{ start: number | null; title: string; fallback: string }> = React.memo(
  ({ start, title, fallback }) => {
    const elapsed = useElapsedSeconds(start);
    return (
      <Text style={styles.biteBannerTimer}>
        {start ? `${title}: ${formatTimer(elapsed)}` : fallback}
      </Text>
    );
  }
);

export const HospitalsScreen: React.FC<Props> = React.memo(({
  onSelectHospital,
  initialCategoryFilter = null,
  onClearCategoryFilter,
  biteMode = false,
  onExitBiteMode,
}) => {
  const { t, loc } = useI18n();
  const {
    hospitals,
    asvCategories,
    coords,
    resolvedAddress,
    isLocating,
    isSyncing,
    refreshLocation,
    syncNow,
    biteTimerStart,
  } = useStore();

  const [query, setQuery] = useState('');
  const [district, setDistrict] = useState<string>('ALL');
  const [snakebiteOnly, setSnakebiteOnly] = useState(!biteMode);
  const [asvOnly, setAsvOnly] = useState(false);
  const [icuOnly, setIcuOnly] = useState(false);
  const [includeClinics, setIncludeClinics] = useState(false);

  // When entering via "Bite Me", show all hospitals (excluding tiny non-ASV clinics by default so victims see real hospitals first)
  useEffect(() => {
    if (biteMode) {
      setQuery('');
      setDistrict('ALL');
      setSnakebiteOnly(false);
      setAsvOnly(false);
      setIcuOnly(false);
      setIncludeClinics(false);
    }
  }, [biteMode]);

  const activeCategoryObj = initialCategoryFilter
    ? asvCategories.find((c) => c.id === initialCategoryFilter)
    : null;

  // Precompute normalized search strings ONCE when hospitals change
  const searchIndex = useMemo(
    () =>
      hospitals.map((h) => {
        const hayRaw = `${h.name} ${h.district} ${h.taluka} ${h.address}`.toLowerCase();
        const hayCompact = hayRaw.replace(/[^a-z0-9\u0900-\u097f]/g, '');
        const hayNorm = hayCompact.replace(/([a-z])\1+/g, '$1');
        return { hospital: h, hayRaw, hayCompact, hayNorm };
      }),
    [hospitals]
  );

  // Compute GPS distances & sort ONCE when location or hospital list changes
  const sortedByDistance = useMemo(
    () =>
      searchIndex
        .map((entry) => ({
          ...entry,
          distance: haversineKm(
            coords.latitude,
            coords.longitude,
            entry.hospital.latitude,
            entry.hospital.longitude
          ),
        }))
        .sort((a, b) => a.distance - b.distance),
    [searchIndex, coords.latitude, coords.longitude]
  );

  // Fast boolean scan on every keystroke or chip tap (no regex, no haversine, no sort)
  const filtered = useMemo(() => {
    const rawQ = query.trim().toLowerCase();
    const qNorm = rawQ ? normalizeSearch(rawQ) : '';
    const qCompact = rawQ ? rawQ.replace(/[^a-z0-9\u0900-\u097f]/g, '') : '';
    return sortedByDistance.filter(({ hospital: h, hayRaw, hayCompact, hayNorm }) => {
      if (!includeClinics && h.facilityType === 'clinic') return false;
      if (snakebiteOnly && !h.treatsSnakebite) return false;
      if (asvOnly && h.asvStatus !== 'available') return false;
      if (icuOnly && !h.hasIcuVentilator) return false;
      if (district !== 'ALL' && h.district !== district) return false;
      if (initialCategoryFilter) {
        const entry = h.categoryStock.find((c) => c.categoryId === initialCategoryFilter);
        if (!entry || entry.status !== 'available') return false;
      }
      if (rawQ) {
        if (hayRaw.includes(rawQ)) return true;
        if (qCompact && hayCompact.includes(qCompact)) return true;
        if (qNorm && hayNorm.includes(qNorm)) return true;
        return false;
      }
      return true;
    });
  }, [sortedByDistance, query, district, snakebiteOnly, asvOnly, icuOnly, includeClinics, initialCategoryFilter]);

  const sourceLabel = useCallback(
    (src: string) => {
      if (src === 'hospital_self_update') return t.srcSelfUpdate;
      if (src === 'dho_nhm_list') return t.srcDhoNhm;
      if (src === 'state_drug_store') return t.srcStateDrugStore;
      return t.srcAdminVerified;
    },
    [t]
  );

  const renderHospitalItem = useCallback(
    ({ item: { hospital: h, distance } }: { item: { hospital: Hospital; distance: number } }) => {
      const isClinic = h.facilityType === 'clinic';
      return (
        <Card style={styles.hospCard}>
          <Pressable onPress={() => onSelectHospital(h.id)}>
            <View style={styles.rowBetween}>
              {isClinic ? (
                <View style={styles.clinicBadgePill}>
                  <Ionicons name="medkit-outline" size={12} color="#92400E" />
                  <Text style={styles.clinicBadgeText}>{t.clinicBadge}</Text>
                </View>
              ) : (
                <StatusBadge status={h.asvStatus} />
              )}
              <Text style={styles.distance}>
                {distance.toFixed(1)} {t.kmAway}
              </Text>
            </View>

            <Text style={styles.hospName}>{h.name}</Text>
            <Text style={styles.hospMeta}>
              {h.taluka ? `${h.taluka}, ` : ''}
              {h.district}
              {h.vialsInStock !== null ? ` • ${h.vialsInStock} ${t.vials}` : ''}
            </Text>

            {/* Tags row */}
            <View style={styles.tagsRow}>
              <View style={styles.tag}>
                <Text style={styles.tagText}>
                  {isClinic ? t.clinicBadge : h.onGovernmentList ? t.govtListBadge : t.nonGovtBadge}
                </Text>
              </View>
              {h.hasIcuVentilator ? (
                <View style={[styles.tag, { backgroundColor: colors.indigoSoft }]}>
                  <Text style={[styles.tagText, { color: colors.indigo }]}>{t.icuBadge}</Text>
                </View>
              ) : null}
              <View style={styles.tag}>
                <Text style={styles.tagText}>{sourceLabel(h.verificationSource)}</Text>
              </View>
            </View>

            {/* Last confirmed timestamp */}
            {!isClinic ? (
              <View style={styles.confirmedRow}>
                <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                <Text style={styles.confirmedText}>
                  {t.lastConfirmed}:{' '}
                  <Text style={{ fontWeight: '700', color: colors.text }}>
                    {formatRelativeTime(h.lastConfirmedAt, {
                      justNow: t.justNow,
                      minutesAgo: t.minutesAgo,
                      hoursAgo: t.hoursAgo,
                      daysAgo: t.daysAgo,
                      neverConfirmed: t.neverConfirmed,
                    })}
                  </Text>
                </Text>
              </View>
            ) : null}

            {isClinic ? (
              <View style={styles.warnStrip}>
                <Ionicons name="alert-circle" size={14} color="#92400E" />
                <Text style={styles.warnStripText}>{t.clinicWarning}</Text>
              </View>
            ) : h.asvStatus === 'verification_overdue' ? (
              <View style={styles.warnStrip}>
                <Ionicons name="warning" size={14} color="#92400E" />
                <Text style={styles.warnStripText}>{t.callBeforeTravel}</Text>
              </View>
            ) : null}
          </Pressable>

          {/* One-tap Call & Navigate */}
          <View style={styles.actionRow}>
            <Pressable
              onPress={() => callPhoneNumber(h.emergencyPhone || h.phone)}
              style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.navy }, pressed && { opacity: 0.72 }]}
            >
              <Ionicons name="call" size={16} color={colors.white} />
              <Text style={styles.actionText}>{t.callHospital}</Text>
            </Pressable>
            <Pressable
              onPress={() => openMapNavigation(h.latitude, h.longitude, h.name)}
              style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.tealDark }, pressed && { opacity: 0.72 }]}
            >
              <Ionicons name="navigate" size={16} color={colors.white} />
              <Text style={styles.actionText}>{t.navigate}</Text>
            </Pressable>
            <Pressable
              onPress={() => onSelectHospital(h.id)}
              style={({ pressed }) => [styles.detailBtn, pressed && { opacity: 0.72 }]}
              accessibilityLabel={t.hospitalDetailsTitle}
            >
              <Ionicons name="chevron-forward" size={18} color={colors.navy} />
            </Pressable>
          </View>
        </Card>
      );
    },
    [onSelectHospital, sourceLabel, t]
  );

  const listHeader = (
    <View style={{ gap: 10 }}>
      {/* Active Bite Me Banner */}
      {biteMode ? (
        <View style={styles.biteBanner}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <Ionicons name="warning" size={18} color={colors.white} />
              <Text style={styles.biteBannerTitle}>{t.biteModeBannerTitle}</Text>
            </View>
            {onExitBiteMode ? (
              <Pressable onPress={onExitBiteMode} hitSlop={8}>
                <Ionicons name="close-circle" size={20} color="#FEE2E2" />
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.biteBannerSub}>{t.biteModeBannerSub}</Text>
          <View style={styles.biteBannerBottom}>
            <BiteTimerText
              start={biteTimerStart}
              title={t.biteTimerTitle}
              fallback={`${filtered.length} hospitals`}
            />
            <Pressable
              onPress={() => callPhoneNumber('112')}
              style={styles.biteCallBtn}
            >
              <Ionicons name="call" size={14} color={colors.crimsonDark} />
              <Text style={styles.biteCallText}>112</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* GPS bar */}
      <View style={styles.gpsBar}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          <Ionicons
            name="location"
            size={16}
            color={coords.source === 'gps' ? colors.tealDark : colors.slate}
          />
          <Text style={styles.gpsText} numberOfLines={1}>
            {resolvedAddress || (coords.source === 'gps' ? t.gpsActive : t.gpsFallback)}
          </Text>
        </View>
        <Pressable onPress={() => refreshLocation()} style={styles.gpsRefresh}>
          <Ionicons name="locate" size={14} color={colors.navy} />
          <Text style={styles.gpsRefreshText}>{isLocating ? t.loading : t.refreshGps}</Text>
        </Pressable>
      </View>

      {/* Active ASV category match chip from Snake Identify */}
      {activeCategoryObj ? (
        <View style={styles.categoryBanner}>
          <Ionicons name="shield-checkmark" size={16} color={colors.indigo} />
          <Text style={styles.categoryBannerText} numberOfLines={2}>
            {loc(activeCategoryObj.name)}
          </Text>
          {onClearCategoryFilter ? (
            <Pressable onPress={onClearCategoryFilter} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.indigo} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Search */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.slate} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t.searchHospitalPlaceholder}
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={18} color={colors.slate} />
          </Pressable>
        ) : null}
      </View>

      {/* Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Pressable
          onPress={() => setSnakebiteOnly((v) => !v)}
          style={[styles.chip, snakebiteOnly && styles.chipActive]}
        >
          <Text style={[styles.chipText, snakebiteOnly && styles.chipTextActive]}>
            {t.filterSnakebiteOnly}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setAsvOnly((v) => !v)}
          style={[styles.chip, asvOnly && styles.chipActiveEmerald]}
        >
          <Text style={[styles.chipText, asvOnly && styles.chipTextActive]}>
            {t.filterAsvOnly}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setIcuOnly((v) => !v)}
          style={[styles.chip, icuOnly && styles.chipActive]}
        >
          <Text style={[styles.chipText, icuOnly && styles.chipTextActive]}>
            {t.filterIcuOnly}
          </Text>
        </Pressable>
        <Pressable
          onPress={() =>
            setIncludeClinics((v) => {
              const next = !v;
              if (next) setSnakebiteOnly(false);
              return next;
            })
          }
          style={[styles.chip, includeClinics && styles.chipActiveAmber]}
        >
          <Text style={[styles.chipText, includeClinics && styles.chipTextActive]}>
            {t.filterIncludeClinics}
          </Text>
        </Pressable>
      </ScrollView>

      {/* District selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Pressable
          onPress={() => setDistrict('ALL')}
          style={[styles.distChip, district === 'ALL' && styles.distChipActive]}
        >
          <Text style={[styles.distText, district === 'ALL' && styles.distTextActive]}>
            {t.allDistricts}
          </Text>
        </Pressable>
        {ALL_DISTRICTS.map((d) => (
          <Pressable
            key={d}
            onPress={() => setDistrict(d)}
            style={[styles.distChip, district === d && styles.distChipActive]}
          >
            <Text style={[styles.distText, district === d && styles.distTextActive]}>{d}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Offline note + count */}
      <View style={styles.offlineHint}>
        <Ionicons name="cloud-offline" size={14} color={colors.slate} />
        <Text style={styles.offlineHintText}>
          {filtered.length} {t.resultsCountLabel} • {t.cachedOfflineNote}
        </Text>
      </View>
    </View>
  );

  return (
    <FlatList
      style={styles.scroll}
      contentContainerStyle={styles.content}
      data={filtered}
      keyExtractor={(item) => item.hospital.id}
      renderItem={renderHospitalItem}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={
        <Card>
          <Text style={styles.emptyText}>{t.noHospitalsMatch}</Text>
        </Card>
      }
      initialNumToRender={12}
      maxToRenderPerBatch={12}
      windowSize={7}
      removeClippedSubviews
      keyboardShouldPersistTaps="handled"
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
    />
  );
});

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: 10,
    paddingBottom: 110,
  },
  gpsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  gpsText: {
    fontSize: 12,
    color: colors.textSecondary,
    flex: 1,
  },
  gpsRefresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.navySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  gpsRefreshText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.navy,
  },
  categoryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.indigoSoft,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  categoryBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.indigo,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  chipActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  chipActiveEmerald: {
    backgroundColor: colors.emerald,
    borderColor: colors.emerald,
  },
  chipActiveAmber: {
    backgroundColor: '#B45309',
    borderColor: '#B45309',
  },
  clinicBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.amberSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  clinicBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#92400E',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.white,
  },
  distChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
  },
  distChipActive: {
    backgroundColor: colors.tealDark,
  },
  distText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  distTextActive: {
    color: colors.white,
  },
  offlineHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  offlineHintText: {
    fontSize: 11,
    color: colors.textMuted,
    flex: 1,
  },
  hospCard: {
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  distance: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.navy,
  },
  hospName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginTop: 8,
  },
  hospMeta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  tag: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  confirmedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  confirmedText: {
    fontSize: 12,
    color: colors.textMuted,
  },
  warnStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.amberSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    marginTop: 8,
  },
  warnStripText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#92400E',
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '800',
  },
  detailBtn: {
    width: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 14,
  },
  biteBanner: {
    backgroundColor: '#9A3412',
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: 6,
  },
  biteBannerTitle: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '900',
    flex: 1,
  },
  biteBannerSub: {
    color: '#FFEDD5',
    fontSize: 12,
    lineHeight: 17,
  },
  biteBannerBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  biteBannerTimer: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  biteCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  biteCallText: {
    color: colors.crimsonDark,
    fontSize: 12.5,
    fontWeight: '900',
  },
});
