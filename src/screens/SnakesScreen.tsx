import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALL_DISTRICTS, DISTRICT_SEASONAL_TIPS, SNAKE_SPECIES } from '../data/seed';
import { SNAKE_IMAGES } from '../data/snakeImages';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { Card } from '../components/Card';

interface Props {
  onOpenIdentify: () => void;
  onFindHospitalsForCategory: (categoryId: string | null) => void;
}

export const SnakesScreen: React.FC<Props> = ({ onOpenIdentify, onFindHospitalsForCategory }) => {
  const { t, loc } = useI18n();
  const [tab, setTab] = useState<'gallery' | 'compare' | 'seasonal'>('gallery');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('Pune');

  const tip =
    DISTRICT_SEASONAL_TIPS.find((d) => d.district === selectedDistrict) || DISTRICT_SEASONAL_TIPS[0];

  const venomousList = SNAKE_SPECIES.filter((s) => s.category === 'venomous');
  const nonVenomousList = SNAKE_SPECIES.filter((s) => s.category === 'non_venomous');

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Educational disclaimer (Requirement #13) */}
      <View style={styles.disclaimer}>
        <Ionicons name="information-circle" size={20} color="#92400E" />
        <View style={{ flex: 1 }}>
          <Text style={styles.disclaimerTitle}>{t.eduDisclaimerTitle}</Text>
          <Text style={styles.disclaimerBody}>{t.eduDisclaimerBody}</Text>
        </View>
      </View>

      {/* CTA to possible species + ASV check */}
      <Pressable onPress={onOpenIdentify} style={styles.identifyCta}>
        <Ionicons name="camera" size={20} color={colors.white} />
        <Text style={styles.identifyCtaText}>{t.possibleIdBtn}</Text>
        <Ionicons name="chevron-forward" size={18} color="#E0E7FF" />
      </Pressable>

      {/* Sub-tabs */}
      <View style={styles.tabRow}>
        {[
          { key: 'gallery', label: t.tabGallery },
          { key: 'compare', label: t.tabEduCompare },
          { key: 'seasonal', label: t.tabSeasonal },
        ].map((item) => {
          const active = tab === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setTab(item.key as 'gallery' | 'compare' | 'seasonal')}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* TAB 1: Regional Species Gallery */}
      {tab === 'gallery' ? (
        <View style={{ gap: 12 }}>
          {SNAKE_SPECIES.map((snake) => {
            const isVen = snake.category === 'venomous';
            return (
              <Card key={snake.id} style={styles.snakeCard}>
                <Image source={SNAKE_IMAGES[snake.imageKey]} style={styles.snakeImg} resizeMode="cover" />
                <View style={styles.snakeBody}>
                  <View style={styles.rowBetween}>
                    <View
                      style={[
                        styles.riskPill,
                        { backgroundColor: isVen ? colors.crimsonSoft : colors.tealSoft },
                      ]}
                    >
                      <Text
                        style={[
                          styles.riskText,
                          { color: isVen ? colors.crimsonDark : colors.tealDark },
                        ]}
                      >
                        {loc(snake.riskBadge)}
                      </Text>
                    </View>
                    <Text style={styles.lenText}>{snake.lengthRange}</Text>
                  </View>

                  <Text style={styles.snakeName}>{loc(snake.commonName)}</Text>
                  <Text style={styles.sciName}>{snake.scientificName}</Text>
                  <Text style={styles.noteText}>{loc(snake.localNote)}</Text>

                  <Text style={styles.subLbl}>{t.keyFeatures}</Text>
                  {snake.keyFeatures.map((feat, idx) => (
                    <Text key={idx} style={styles.bullet}>
                      • {loc(feat)}
                    </Text>
                  ))}

                  <View style={styles.lookAlikeBox}>
                    <Text style={styles.lookAlikeLbl}>{t.lookAlikeWarning}:</Text>
                    <Text style={styles.lookAlikeText}>{loc(snake.lookAlikeNote)}</Text>
                  </View>

                  {isVen ? (
                    <Pressable
                      onPress={() =>
                        onFindHospitalsForCategory(snake.asvCategoryIds[0] || 'polyvalent_asv')
                      }
                      style={styles.asvBtn}
                    >
                      <Ionicons name="medkit" size={15} color={colors.white} />
                      <Text style={styles.asvBtnText}>{t.checkAsvCoverageBtn}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </Card>
            );
          })}
        </View>
      ) : null}

      {/* TAB 2: Educational Venomous vs Non-Venomous Comparison */}
      {tab === 'compare' ? (
        <View style={{ gap: 12 }}>
          <Card style={{ borderColor: colors.crimsonBorder, gap: 10 }}>
            <View style={styles.rowStart}>
              <Ionicons name="warning" size={18} color={colors.crimsonDark} />
              <Text style={[styles.compareHeading, { color: colors.crimsonDark }]}>
                {t.venomousLabel} (Big Four)
              </Text>
            </View>
            {venomousList.map((s) => (
              <View key={s.id} style={styles.miniRow}>
                <Image source={SNAKE_IMAGES[s.imageKey]} style={styles.miniThumb} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.miniName}>{loc(s.commonName)}</Text>
                  <Text style={styles.miniSub}>
                    {s.venomType ? `${loc(s.venomType)} • ` : ''}
                    {loc(s.activityTime)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>

          <Card style={{ borderColor: '#5EEAD4', gap: 10 }}>
            <View style={styles.rowStart}>
              <Ionicons name="leaf" size={18} color={colors.tealDark} />
              <Text style={[styles.compareHeading, { color: colors.tealDark }]}>
                {t.nonVenomousLabel}
              </Text>
            </View>
            {nonVenomousList.map((s) => (
              <View key={s.id} style={styles.miniRow}>
                <Image source={SNAKE_IMAGES[s.imageKey]} style={styles.miniThumb} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.miniName}>{loc(s.commonName)}</Text>
                  <Text style={styles.miniSub}>{loc(s.localNote)}</Text>
                </View>
              </View>
            ))}
          </Card>

          <Pressable
            onPress={() => onFindHospitalsForCategory('polyvalent_asv')}
            style={styles.asvBtn}
          >
            <Ionicons name="medkit" size={16} color={colors.white} />
            <Text style={styles.asvBtnText}>{t.findNearestAsv}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* TAB 3: Seasonal & Habitat Tips by District */}
      {tab === 'seasonal' ? (
        <View style={{ gap: 12 }}>
          <Text style={styles.subLbl}>{t.selectDistrictLabel}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {ALL_DISTRICTS.map((d) => (
              <Pressable
                key={d}
                onPress={() => setSelectedDistrict(d)}
                style={[styles.distChip, selectedDistrict === d && styles.distChipActive]}
              >
                <Text style={[styles.distText, selectedDistrict === d && styles.distTextActive]}>
                  {d}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Card style={{ gap: 10 }}>
            <Text style={styles.snakeName}>{tip.district}</Text>

            <View style={styles.tipBlock}>
              <Text style={styles.tipLbl}>{t.peakSeason}</Text>
              <Text style={styles.tipVal}>{loc(tip.peakSeason)}</Text>
            </View>

            <View style={styles.tipBlock}>
              <Text style={styles.tipLbl}>{t.highRiskHabitats}</Text>
              <Text style={styles.tipVal}>{loc(tip.highRiskHabitats)}</Text>
            </View>

            <View style={styles.tipBlock}>
              <Text style={styles.tipLbl}>{t.commonSpecies}</Text>
              <Text style={styles.tipVal}>{loc(tip.commonSpecies)}</Text>
            </View>

            <View style={styles.tipBlock}>
              <Text style={styles.tipLbl}>{t.preventionTips}</Text>
              {tip.preventionTips.map((p, idx) => (
                <Text key={idx} style={styles.bullet}>
                  • {loc(p)}
                </Text>
              ))}
            </View>
          </Card>
        </View>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: 12, paddingBottom: 110 },
  disclaimer: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  disclaimerTitle: { fontSize: 13, fontWeight: '800', color: '#92400E' },
  disclaimerBody: { fontSize: 12, color: '#78350F', marginTop: 2, lineHeight: 17 },
  identifyCta: {
    backgroundColor: colors.indigo,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  identifyCtaText: { flex: 1, color: colors.white, fontSize: 14, fontWeight: '800' },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: 3,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: colors.surface,
  },
  tabText: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted },
  tabTextActive: { color: colors.navy, fontWeight: '800' },
  snakeCard: { padding: 0, overflow: 'hidden' },
  snakeImg: { width: '100%', height: 190, backgroundColor: colors.surfaceAlt },
  snakeBody: { padding: spacing.lg, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowStart: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  riskPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  riskText: { fontSize: 11, fontWeight: '800' },
  lenText: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  snakeName: { fontSize: 17, fontWeight: '900', color: colors.text, marginTop: 2 },
  sciName: { fontSize: 12.5, fontStyle: 'italic', color: colors.textMuted },
  noteText: { fontSize: 13, color: colors.textSecondary, lineHeight: 18 },
  subLbl: { fontSize: 12, fontWeight: '800', color: colors.navy, marginTop: 4 },
  bullet: { fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 },
  lookAlikeBox: {
    backgroundColor: colors.surfaceAlt,
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginTop: 4,
  },
  lookAlikeLbl: { fontSize: 11, fontWeight: '800', color: colors.navy },
  lookAlikeText: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  asvBtn: {
    marginTop: 8,
    backgroundColor: colors.navy,
    paddingVertical: 11,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  asvBtnText: { color: colors.white, fontSize: 13, fontWeight: '800' },
  compareHeading: { fontSize: 15, fontWeight: '900' },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  miniThumb: { width: 58, height: 44, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
  miniName: { fontSize: 14, fontWeight: '800', color: colors.text },
  miniSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  distChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  distChipActive: { backgroundColor: colors.tealDark, borderColor: colors.tealDark },
  distText: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  distTextActive: { color: colors.white },
  tipBlock: { gap: 2, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  tipLbl: { fontSize: 12, fontWeight: '800', color: colors.tealDark },
  tipVal: { fontSize: 13, color: colors.text, lineHeight: 19 },
});
