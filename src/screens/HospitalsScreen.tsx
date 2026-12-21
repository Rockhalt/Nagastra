import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALL_DISTRICTS } from '../data/seed';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useStore } from '../services/store';
import { callPhoneNumber, haversineKm, openMapNavigation } from '../services/geo';
import { formatRelativeTime } from '../services/storage';
import { Card } from '../components/Card';
import { StatusBadge } from '../components/StatusBadge';

interface Props {
  onSelectHospital: (hospitalId: string) => void;
  initialCategoryFilter?: string | null;
  onClearCategoryFilter?: () => void;
}

export const HospitalsScreen: React.FC<Props> = ({
  onSelectHospital,
  initialCategoryFilter = null,
  onClearCategoryFilter,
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
  } = useStore();

  const [query, setQuery] = useState('');
  const [district, setDistrict] = useState<string>('ALL');
  const [snakebiteOnly, setSnakebiteOnly] = useState(true);
  const [asvOnly, setAsvOnly] = useState(false);
  const [icuOnly, setIcuOnly] = useState(false);

  const activeCategoryObj = initialCategoryFilter
    ? asvCategories.find((c) => c.id === initialCategoryFilter)
    : null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hospitals
      .filter((h) => {
        if (snakebiteOnly && !h.treatsSnakebite) return false;
        if (asvOnly && h.asvStatus !== 'available') return false;
        if (icuOnly && !h.hasIcuVentilator) return false;
        if (district !== 'ALL' && h.district !== district) return false;
        if (initialCategoryFilter) {
          const entry = h.categoryStock.find((c) => c.categoryId === initialCategoryFilter);
          if (!entry || entry.status !== 'available') return false;
        }
        if (q) {
          const hay = `${h.name} ${h.district} ${h.taluka} ${h.address}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((h) => ({
        hospital: h,
        distance: haversineKm(coords.latitude, coords.longitude, h.latitude, h.longitude),
      }))
      .sort((a, b) => a.distance - b.distance);
  }, [hospitals, query, district, snakebiteOnly, asvOnly, icuOnly, initialCategoryFilter, coords]);

  const sourceLabel = (src: string) => {
    if (src === 'hospital_self_update') return t.srcSelfUpdate;
    if (src === 'dho_nhm_list') return t.srcDhoNhm;
    if (src === 'state_drug_store') return t.srcStateDrugStore;
    return t.srcAdminVerified;
  };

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

      {/* Offline note */}
      <View style={styles.offlineHint}>
        <Ionicons name="cloud-offline" size={14} color={colors.slate} />
        <Text style={styles.offlineHintText}>{t.cachedOfflineNote}</Text>
      </View>

      {/* List */}
      {filtered.length === 0 ? (
        <Card>
          <Text style={styles.emptyText}>{t.noHospitalsMatch}</Text>
        </Card>
      ) : (
        filtered.map(({ hospital: h, distance }) => (
          <Card key={h.id} style={styles.hospCard}>
            <Pressable onPress={() => onSelectHospital(h.id)}>
              <View style={styles.rowBetween}>
                <StatusBadge status={h.asvStatus} />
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
                    {h.onGovernmentList ? t.govtListBadge : t.nonGovtBadge}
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

              {h.asvStatus === 'verification_overdue' ? (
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
                style={[styles.actionBtn, { backgroundColor: colors.navy }]}
              >
                <Ionicons name="call" size={16} color={colors.white} />
                <Text style={styles.actionText}>{t.callHospital}</Text>
              </Pressable>
              <Pressable
                onPress={() => openMapNavigation(h.latitude, h.longitude, h.name)}
                style={[styles.actionBtn, { backgroundColor: colors.tealDark }]}
              >
                <Ionicons name="navigate" size={16} color={colors.white} />
                <Text style={styles.actionText}>{t.navigate}</Text>
              </Pressable>
              <Pressable
                onPress={() => onSelectHospital(h.id)}
                style={[styles.detailBtn]}
                accessibilityLabel={t.hospitalDetailsTitle}
              >
                <Ionicons name="chevron-forward" size={18} color={colors.navy} />
              </Pressable>
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
};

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
});
