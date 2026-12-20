import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { SNAKE_SPECIES } from '../data/seed';
import { SNAKE_IMAGES } from '../data/snakeImages';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useStore } from '../services/store';
import { Card } from '../components/Card';

interface Props {
  onFindHospitalsForCategory: (categoryId: string | null) => void;
}

/**
 * Mirrors flowchart branch:
 *   Identify Snake -> Upload Photo OR Select Snake from Gallery ->
 *   Possible Species -> Check Clinically Verified ASV Coverage ->
 *   Find Nearby Hospitals + Match Location + ASV Coverage
 * Strictly framed with educational disclaimer (never replaces medical diagnosis).
 */
export const SnakeIdentifyScreen: React.FC<Props> = ({ onFindHospitalsForCategory }) => {
  const { t, loc } = useI18n();
  const { asvCategories } = useStore();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>('spectacled_cobra');

  const selectedSpecies =
    SNAKE_SPECIES.find((s) => s.id === selectedSpeciesId) || SNAKE_SPECIES[0];

  const matchedCategories = asvCategories.filter((cat) =>
    selectedSpecies.asvCategoryIds.includes(cat.id)
  );

  const pickImage = async (useCamera: boolean) => {
    try {
      const perm = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.5, allowsEditing: false })
        : await ImagePicker.launchImageLibraryAsync({ quality: 0.5, mediaTypes: ['images'] });

      if (!result.canceled && result.assets[0]?.uri) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch {
      // Gracefully ignore picker cancel/web issues
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Strong Educational Disclaimer */}
      <View style={styles.warnBox}>
        <Ionicons name="shield-outline" size={20} color={colors.crimsonDark} />
        <Text style={styles.warnText}>{t.identifyDisclaimer}</Text>
      </View>

      {/* Photo attachment box */}
      <Card style={{ gap: 10 }}>
        <Text style={styles.sectionTitle}>{t.uploadPhoto}</Text>
        {photoUri ? (
          <View style={{ gap: 8 }}>
            <Image source={{ uri: photoUri }} style={styles.previewImg} resizeMode="cover" />
            <Pressable onPress={() => setPhotoUri(null)} style={styles.removeBtn}>
              <Ionicons name="trash-outline" size={14} color={colors.crimsonDark} />
              <Text style={styles.removeText}>{t.cancel}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.btnRow}>
            <Pressable onPress={() => pickImage(true)} style={styles.photoBtn}>
              <Ionicons name="camera" size={18} color={colors.navy} />
              <Text style={styles.photoBtnText}>{t.takePhoto}</Text>
            </Pressable>
            <Pressable onPress={() => pickImage(false)} style={styles.photoBtn}>
              <Ionicons name="images" size={18} color={colors.navy} />
              <Text style={styles.photoBtnText}>{t.chooseFromGallery}</Text>
            </Pressable>
          </View>
        )}
      </Card>

      {/* Select possible species from field guide */}
      <Text style={styles.sectionTitle}>{t.orSelectFromList}</Text>
      <View style={styles.grid}>
        {SNAKE_SPECIES.map((s) => {
          const active = s.id === selectedSpeciesId;
          const isVen = s.category === 'venomous';
          return (
            <Pressable
              key={s.id}
              onPress={() => setSelectedSpeciesId(s.id)}
              style={[styles.speciesTile, active && styles.speciesTileActive]}
            >
              <Image source={SNAKE_IMAGES[s.imageKey]} style={styles.tileImg} />
              <View style={styles.tileBody}>
                <Text style={styles.tileName} numberOfLines={2}>
                  {loc(s.commonName)}
                </Text>
                <Text
                  style={[
                    styles.tileRisk,
                    { color: isVen ? colors.crimsonDark : colors.tealDark },
                  ]}
                >
                  {isVen ? t.venomousLabel : t.nonVenomousLabel}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Clinically verified ASV coverage match */}
      <Card style={{ gap: 10, borderColor: colors.indigo }}>
        <Text style={styles.sectionTitle}>{t.matchedCoverageTitle}</Text>
        <Text style={styles.selectedName}>
          {loc(selectedSpecies.commonName)} ({selectedSpecies.scientificName})
        </Text>

        {matchedCategories.length > 0 ? (
          <>
            {matchedCategories.map((cat) => (
              <View key={cat.id} style={styles.covItem}>
                <Ionicons name="checkmark-circle" size={18} color={colors.emerald} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.covTitle}>{loc(cat.name)}</Text>
                  <Text style={styles.covDesc}>{loc(cat.description)}</Text>
                </View>
              </View>
            ))}
            <Pressable
              onPress={() => onFindHospitalsForCategory(matchedCategories[0].id)}
              style={styles.ctaBtn}
            >
              <Ionicons name="medkit" size={18} color={colors.white} />
              <Text style={styles.ctaText}>{t.viewMatchedHospitals}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.infoStrip}>
              <Ionicons name="information-circle" size={18} color={colors.tealDark} />
              <Text style={styles.infoStripText}>{t.noAsvNeededNote}</Text>
            </View>
            <Pressable
              onPress={() => onFindHospitalsForCategory('polyvalent_asv')}
              style={[styles.ctaBtn, { backgroundColor: colors.navy }]}
            >
              <Ionicons name="medkit" size={18} color={colors.white} />
              <Text style={styles.ctaText}>{t.findNearestAsv}</Text>
            </Pressable>
          </>
        )}

        <Text style={styles.emergencyFoot}>{t.treatAsEmergencyNote}</Text>
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: 12, paddingBottom: 110 },
  warnBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.crimsonSoft,
    borderWidth: 1,
    borderColor: colors.crimsonBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  warnText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: '#991B1B', lineHeight: 18 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.navy },
  btnRow: { flexDirection: 'row', gap: 10 },
  photoBtn: {
    flex: 1,
    backgroundColor: colors.navySoft,
    paddingVertical: 14,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  photoBtnText: { fontSize: 13, fontWeight: '800', color: colors.navy },
  previewImg: { width: '100%', height: 180, borderRadius: radius.md },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingVertical: 4,
  },
  removeText: { fontSize: 12, fontWeight: '700', color: colors.crimsonDark },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  speciesTile: {
    width: '48.3%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.border,
  },
  speciesTileActive: { borderColor: colors.indigo },
  tileImg: { width: '100%', height: 96, backgroundColor: colors.surfaceAlt },
  tileBody: { padding: 8, gap: 2 },
  tileName: { fontSize: 12.5, fontWeight: '800', color: colors.text },
  tileRisk: { fontSize: 10.5, fontWeight: '700' },
  selectedName: { fontSize: 15, fontWeight: '900', color: colors.text },
  covItem: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.emeraldSoft,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  covTitle: { fontSize: 13, fontWeight: '800', color: '#065F46' },
  covDesc: { fontSize: 11.5, color: '#065F46', marginTop: 1 },
  ctaBtn: {
    backgroundColor: colors.indigo,
    paddingVertical: 13,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  ctaText: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  infoStrip: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.tealSoft,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  infoStripText: { flex: 1, fontSize: 12.5, color: colors.tealDark, lineHeight: 17 },
  emergencyFoot: { fontSize: 11.5, color: colors.textMuted, fontStyle: 'italic' },
});
