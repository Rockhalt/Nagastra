import { Linking, Platform, Share } from 'react-native';
import { BiteSite, Coordinates, Hospital, Language } from '../types';
import { formatTimer } from '../components/SOSButton';

export const BITE_SITE_LABELS: Record<BiteSite, { en: string; mr: string; hi: string }> = {
  foot_ankle: { en: 'Foot / Ankle', mr: 'पाय / घोटा', hi: 'पैर / टखना' },
  lower_leg: { en: 'Lower Leg / Calf', mr: 'पायाचा खालचा भाग / पोटरी', hi: 'निचला पैर / पिंडली' },
  hand_finger: { en: 'Hand / Finger', mr: 'हात / बोट', hi: 'हाथ / उंगली' },
  arm: { en: 'Arm / Forearm', mr: 'हात / दंड', hi: 'बांह / अग्रबाहु' },
  other: { en: 'Other Area', mr: 'इतर भाग', hi: 'अन्य स्थान' },
};

export interface EmergencyShareInput {
  lang: Language;
  patientName?: string;
  biteTimerStart: number | null;
  elapsedSeconds: number;
  biteSite: BiteSite | null;
  symptomLabels: string[];
  coords: Coordinates;
  resolvedAddress: string | null;
  nearestHospital?: { hospital: Hospital; distanceKm: number } | null;
  emergencyNotes?: string;
}

export const buildEmergencyMessage = (input: EmergencyShareInput): string => {
  const mapsUrl = `https://www.google.com/maps?q=${input.coords.latitude.toFixed(6)},${input.coords.longitude.toFixed(6)}`;
  const header =
    input.lang === 'mr'
      ? '🚨 आपत्कालीन सर्पदंश मदत (नागास्त्र)'
      : input.lang === 'hi'
      ? '🚨 आपातकालीन सर्पदंश सहायता (नागास्त्र)'
      : '🚨 SNAKEBITE EMERGENCY (NAGASTRA)';

  const lines: string[] = [header];

  if (input.patientName) {
    lines.push(`Patient: ${input.patientName}`);
  }
  if (input.biteTimerStart) {
    const biteTimeStr = new Date(input.biteTimerStart).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    lines.push(`Bite time: ${biteTimeStr} (Elapsed: ${formatTimer(input.elapsedSeconds)})`);
  }
  if (input.biteSite) {
    lines.push(`Bite site: ${BITE_SITE_LABELS[input.biteSite][input.lang]}`);
  }
  if (input.symptomLabels.length > 0) {
    lines.push(`Symptoms: ${input.symptomLabels.join('; ')}`);
  }
  if (input.emergencyNotes?.trim()) {
    lines.push(`Notes: ${input.emergencyNotes.trim()}`);
  }

  lines.push(
    `Location: ${input.resolvedAddress ? `${input.resolvedAddress} — ` : ''}${mapsUrl}`
  );

  if (input.nearestHospital) {
    lines.push(
      `Nearest ASV Hospital: ${input.nearestHospital.hospital.name} (${input.nearestHospital.distanceKm.toFixed(1)} km) — ${input.nearestHospital.hospital.emergencyPhone || input.nearestHospital.hospital.phone}`
    );
  }

  lines.push('Call 112 immediately for emergency ambulance.');
  return lines.join('\n');
};

const normalizeIndianPhoneForWhatsApp = (phone: string): string => {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

/**
 * Opens native SMS app pre-filled with the emergency message and GPS Maps link.
 * Works offline (cellular SMS requires zero mobile internet data).
 */
export const sendEmergencySms = async (message: string, phone?: string): Promise<boolean> => {
  const cleanPhone = (phone || '').replace(/[^\d+]/g, '');
  const separator = Platform.OS === 'ios' ? '&' : '?';
  const url = `sms:${cleanPhone}${separator}body=${encodeURIComponent(message)}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
};

/**
 * Opens WhatsApp pre-filled with the emergency message and GPS Maps link.
 */
export const sendEmergencyWhatsApp = async (message: string, phone?: string): Promise<boolean> => {
  const waPhone = phone ? normalizeIndianPhoneForWhatsApp(phone) : '';
  const url = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
};

export const shareEmergencySummary = async (message: string): Promise<boolean> => {
  try {
    await Share.share({
      title: 'Nagastra Snakebite Emergency Summary',
      message,
    });
    return true;
  } catch {
    return false;
  }
};
