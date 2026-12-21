import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';
import { Coordinates } from '../types';

export const DEFAULT_COORDS: Coordinates = {
  latitude: 18.5204,
  longitude: 73.8567,
  source: 'default_pune',
};

export const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export const requestCurrentLocation = async (): Promise<Coordinates> => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return DEFAULT_COORDS;
    }
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      source: 'gps',
    };
  } catch {
    return DEFAULT_COORDS;
  }
};

/**
 * Online reverse geocoding via OpenStreetMap Nominatim (free, no API key required).
 * Returns a short readable address (e.g., "Parel, Mumbai") when online, or null when offline.
 */
export const reverseGeocodeCoords = async (coords: Coordinates): Promise<string | null> => {
  if (coords.source !== 'gps') return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.latitude}&lon=${coords.longitude}&zoom=14&addressdetails=1`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'NagastraEmergencyApp/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        suburb?: string;
        neighbourhood?: string;
        village?: string;
        town?: string;
        city?: string;
        state_district?: string;
        county?: string;
      };
    };
    const addr = data.address;
    if (!addr) return data.display_name ? data.display_name.split(',').slice(0, 2).join(', ') : null;
    const area = addr.suburb || addr.neighbourhood || addr.village || addr.town;
    const city = addr.city || addr.state_district || addr.county;
    if (area && city && area !== city) return `${area}, ${city}`;
    return area || city || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

export const callPhoneNumber = (phone: string): void => {
  const cleaned = phone.replace(/[^\d+]/g, '');
  const url = `tel:${cleaned}`;
  Linking.openURL(url).catch(() => {});
};

export const openMapNavigation = (lat: number, lng: number, label: string): void => {
  const encodedLabel = encodeURIComponent(label);
  const url =
    Platform.OS === 'ios'
      ? `maps://?daddr=${lat},${lng}&q=${encodedLabel}`
      : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  Linking.openURL(url).catch(() => {});
};

export const formatCoords = (coords: Coordinates): string =>
  `${coords.latitude.toFixed(4)}° N, ${coords.longitude.toFixed(4)}° E`;
