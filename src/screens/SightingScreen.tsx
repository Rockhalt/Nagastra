import React, { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { ALL_DISTRICTS } from '../data/seed';
import { colors, radius, spacing } from '../theme/colors';
import { useI18n } from '../i18n';
import { useStore } from '../services/store';
import { formatCoords } from '../services/geo';
import { Card } from '../components/Card';

export const SightingScreen: React.FC = () => {
  const { t } = useI18n();
  const { sightings, addSighting, coords, resolvedAddress, refreshLocation, activeUser } = useStore();

  const [speciesHint, setSpeciesHint] = useState('');
  const [district, setDistrict] = useState(activeUser?.district || 'Pune');
  const [locationLabel, setLocationLabel] = useState('');
  const [habitat, setHabitat] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState(false);

  const pickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;
      const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.5, mediaTypes: ['images'] });
      if (!result.canceled && result.assets[0]?.uri) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch {
      // ignore
    }
  };

  const handleSubmit = () => {
    if (!locationLabel.trim()) {
      Alert.alert(t.appName, t.requiredField);
      return;
    }
    addSighting({
      speciesHint: speciesHint.trim() || 'Unknown / Unsure',
      district,
      locationLabel,
      habitat,
      notes,
      photoUri,
      sightedAt: new Date().toISOString(),
    });
    setSpeciesHint('');
    setLocationLabel('');
    setHabitat('');
    setNotes('');
    setPhotoUri(null);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 4000);
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <Text style={styles.intro}>{t.sightingIntro}</Text>

      <Card style={{ gap: 10 }}>
        {/* GPS snapshot (shows live online place name when connected) */}
        <View style={styles.gpsBox}>
          <Ionicons name="location" size={16} color={colors.tealDark} />
          <Pressable
            style={{ flex: 1 }}
            onPress={() => {
              if (resolvedAddress && !locationLabel.trim()) {
                setLocationLabel(resolvedAddress);
              }
            }}
          >
            <Text style={styles.gpsText} numberOfLines={1}>
              {resolvedAddress ? `${resolvedAddress} • ${formatCoords(coords)}` : formatCoords(coords)}
            </Text>
          </Pressable>
          <Pressable onPress={() => refreshLocation()}>
            <Text style={styles.refresh}>{t.refreshGps}</Text>
          </Pressable>
        </View>

        {/* District chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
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

        <TextInput
          value={speciesHint}
          onChangeText={setSpeciesHint}
          placeholder={t.speciesHintLabel}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />
        <TextInput
          value={locationLabel}
          onChangeText={setLocationLabel}
          placeholder={`${t.locationDesc} *`}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />
        <TextInput
          value={habitat}
          onChangeText={setHabitat}
          placeholder={t.habitatLabel}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder={t.sightingNotesLabel}
          placeholderTextColor={colors.textMuted}
          multiline
          style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
        />

        {/* Photo attach */}
        {photoUri ? (
          <View style={{ gap: 6 }}>
            <Image source={{ uri: photoUri }} style={styles.preview} />
            <Pressable onPress={() => setPhotoUri(null)}>
              <Text style={styles.removeLink}>{t.cancel}</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={pickPhoto} style={styles.photoBtn}>
            <Ionicons name="image-outline" size={18} color={colors.navy} />
            <Text style={styles.photoBtnText}>{t.chooseFromGallery}</Text>
          </Pressable>
        )}

        <Pressable onPress={handleSubmit} style={styles.submitBtn}>
          <Ionicons name="checkmark-circle" size={18} color={colors.white} />
          <Text style={styles.submitText}>{t.submitSighting}</Text>
        </Pressable>

        {savedMsg ? (
          <View style={styles.successBox}>
            <Ionicons name="checkmark-circle" size={16} color="#065F46" />
            <Text style={styles.successText}>{t.sightingSuccess}</Text>
          </View>
        ) : null}
      </Card>

      {/* Recent Sightings Log */}
      <Text style={styles.sectionTitle}>{t.recentSightings}</Text>
      {sightings.map((s) => (
        <Card key={s.id} style={{ gap: 6 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.sightSpecies}>{s.speciesHint}</Text>
            <Text style={styles.sightDate}>{new Date(s.sightedAt).toLocaleDateString()}</Text>
          </View>
          <Text style={styles.sightLoc}>
            {s.locationLabel} • {s.district}
          </Text>
          {s.habitat ? <Text style={styles.sightMeta}>{s.habitat}</Text> : null}
          {s.notes ? <Text style={styles.sightMeta}>{s.notes}</Text> : null}
          {s.photoUri ? <Image source={{ uri: s.photoUri }} style={styles.sightThumb} /> : null}
        </Card>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: 12, paddingBottom: 110 },
  intro: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  gpsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.tealSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  gpsText: { flex: 1, fontSize: 12, fontWeight: '700', color: colors.tealDark },
  refresh: { fontSize: 11.5, fontWeight: '800', color: colors.navy },
  distChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  distChipActive: { backgroundColor: colors.navy },
  distText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  distTextActive: { color: colors.white },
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
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.navySoft,
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  photoBtnText: { fontSize: 13, fontWeight: '800', color: colors.navy },
  preview: { width: '100%', height: 150, borderRadius: radius.md },
  removeLink: { fontSize: 12, fontWeight: '700', color: colors.crimsonDark },
  submitBtn: {
    backgroundColor: colors.purple,
    paddingVertical: 13,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.emeraldSoft,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  successText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#065F46' },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.navy, marginTop: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sightSpecies: { fontSize: 14.5, fontWeight: '800', color: colors.text },
  sightDate: { fontSize: 11.5, color: colors.textMuted },
  sightLoc: { fontSize: 12.5, fontWeight: '700', color: colors.tealDark },
  sightMeta: { fontSize: 12, color: colors.textSecondary },
  sightThumb: { width: '100%', height: 130, borderRadius: radius.sm, marginTop: 4 },
});
