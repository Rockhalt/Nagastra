import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import {
  AsvStatus,
  AsvUpdateLog,
  EmergencyReport,
  FacilityType,
  Hospital,
  HospitalAsvEntry,
  RescueRequest,
  RescueStatus,
  Rescuer,
  SnakeSighting,
  UpdateModel,
  VerificationSource,
} from '../types';
import { getSupabase, isSupabaseConfigured } from './supabase';

const SYNC_QUEUE_KEY = '@nagastra_sync_queue_v1';

export type SyncOperation =
  | {
      id: string;
      kind: 'hospital_asv_update';
      createdAt: string;
      payload: {
        hospitalId: string;
        hospitalName: string;
        categoryId: string;
        previousStatus: AsvStatus | null;
        status: AsvStatus;
        vialsCount: number | null;
        updatedById: string;
        updatedByName: string;
        verificationSource: VerificationSource;
        notes: string;
        confirmedAt: string;
      };
    }
  | {
      id: string;
      kind: 'hospital_add';
      createdAt: string;
      payload: {
        name: string;
        district: string;
        taluka: string;
        address: string;
        phone: string;
        latitude: number;
        longitude: number;
        facilityType: FacilityType;
        onGovernmentList: boolean;
        hasIcuVentilator: boolean;
        updateModel: UpdateModel;
      };
    }
  | {
      id: string;
      kind: 'rescue_request_create';
      createdAt: string;
      payload: {
        callerName: string;
        callerPhone: string;
        district: string;
        locationLabel: string;
        latitude: number;
        longitude: number;
        description: string;
        status: RescueStatus;
      };
    }
  | {
      id: string;
      kind: 'sighting_create';
      createdAt: string;
      payload: {
        speciesHint: string;
        district: string;
        locationLabel: string;
        latitude: number | null;
        longitude: number | null;
        habitat: string;
        notes: string;
        sightedAt: string;
      };
    }
  | {
      id: string;
      kind: 'emergency_create';
      createdAt: string;
      payload: {
        district: string;
        latitude: number | null;
        longitude: number | null;
        biteTimestamp: string;
        called112: boolean;
        notes: string;
      };
    };

export const checkInternetReachable = async (): Promise<boolean> => {
  try {
    const state = await Network.getNetworkStateAsync();
    if (!state.isConnected) return false;
    // On some Android builds isInternetReachable can be null briefly before resolving
    return state.isInternetReachable !== false;
  } catch {
    return false;
  }
};

export const loadSyncQueue = async (): Promise<SyncOperation[]> => {
  try {
    const raw = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SyncOperation[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveSyncQueue = async (queue: SyncOperation[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore storage errors on constrained devices
  }
};

export const appendSyncOp = async (op: SyncOperation): Promise<SyncOperation[]> => {
  const current = await loadSyncQueue();
  const next = [...current, op];
  await saveSyncQueue(next);
  return next;
};

const isUuid = (val: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

const pushSingleOp = async (op: SyncOperation): Promise<boolean> => {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    switch (op.kind) {
      case 'sighting_create': {
        const { error } = await sb.from('snake_sightings').insert({
          species_hint: op.payload.speciesHint,
          district: op.payload.district,
          location_label: op.payload.locationLabel,
          latitude: op.payload.latitude,
          longitude: op.payload.longitude,
          habitat: op.payload.habitat,
          notes: op.payload.notes,
          sighted_at: op.payload.sightedAt,
        });
        return !error;
      }
      case 'rescue_request_create': {
        const { error } = await sb.from('rescue_requests').insert({
          caller_name: op.payload.callerName,
          caller_phone: op.payload.callerPhone,
          district: op.payload.district,
          location_label: op.payload.locationLabel,
          latitude: op.payload.latitude,
          longitude: op.payload.longitude,
          description: op.payload.description,
          status: op.payload.status,
        });
        return !error;
      }
      case 'emergency_create': {
        const { error } = await sb.from('emergency_reports').insert({
          district: op.payload.district,
          latitude: op.payload.latitude,
          longitude: op.payload.longitude,
          bite_timestamp: op.payload.biteTimestamp,
          called_112: op.payload.called112,
          notes: op.payload.notes,
        });
        return !error;
      }
      case 'hospital_add': {
        const { error } = await sb.from('hospitals').insert({
          name: op.payload.name,
          district: op.payload.district,
          taluka: op.payload.taluka,
          address: op.payload.address,
          phone: op.payload.phone,
          latitude: op.payload.latitude,
          longitude: op.payload.longitude,
          facility_type: op.payload.facilityType,
          on_government_list: op.payload.onGovernmentList,
          has_icu_ventilator: op.payload.hasIcuVentilator,
          update_model: op.payload.updateModel,
          asv_status: 'not_reported',
        });
        return !error;
      }
      case 'hospital_asv_update': {
        // Only write to Supabase if hospitalId is a real UUID from Supabase
        if (!isUuid(op.payload.hospitalId)) {
          // Demo local-seed ID cannot satisfy UUID FK; mark flushed so queue doesn't stall
          return true;
        }
        const { error: stockErr } = await sb.from('hospital_asv_stock').upsert(
          {
            hospital_id: op.payload.hospitalId,
            category_id: op.payload.categoryId,
            status: op.payload.status,
            vials_count: op.payload.vialsCount,
            updated_by_staff_id: op.payload.updatedById,
            verification_source: op.payload.verificationSource,
            confirmed_at: op.payload.confirmedAt,
          },
          { onConflict: 'hospital_id,category_id' }
        );
        if (stockErr) return false;

        if (op.payload.categoryId === 'polyvalent_asv') {
          await sb
            .from('hospitals')
            .update({
              asv_status: op.payload.status,
              vials_in_stock: op.payload.vialsCount,
              last_confirmed_at: op.payload.confirmedAt,
              last_confirmed_by: `${op.payload.updatedByName} (${op.payload.updatedById})`,
              verification_source: op.payload.verificationSource,
              updated_at: op.payload.confirmedAt,
            })
            .eq('id', op.payload.hospitalId);
        }

        await sb.from('asv_update_history').insert({
          hospital_id: op.payload.hospitalId,
          category_id: op.payload.categoryId,
          previous_status: op.payload.previousStatus,
          new_status: op.payload.status,
          vials_count: op.payload.vialsCount,
          updated_by_id: op.payload.updatedById,
          updated_by_name: op.payload.updatedByName,
          verification_source: op.payload.verificationSource,
          notes: op.payload.notes,
        });
        return true;
      }
      default:
        return true;
    }
  } catch {
    return false;
  }
};

export const flushSyncQueue = async (): Promise<{ flushed: number; remaining: SyncOperation[] }> => {
  const queue = await loadSyncQueue();
  if (!isSupabaseConfigured || queue.length === 0) {
    return { flushed: 0, remaining: queue };
  }

  const remaining: SyncOperation[] = [];
  let flushed = 0;

  for (const op of queue) {
    const ok = await pushSingleOp(op);
    if (ok) {
      flushed += 1;
    } else {
      remaining.push(op);
    }
  }

  await saveSyncQueue(remaining);
  return { flushed, remaining };
};

export interface RemoteStatePayload {
  hospitals?: Hospital[];
  rescuers?: Rescuer[];
  sightings?: SnakeSighting[];
  rescueRequests?: RescueRequest[];
  emergencyReports?: EmergencyReport[];
  updateHistory?: AsvUpdateLog[];
}

export const pullRemoteState = async (): Promise<RemoteStatePayload | null> => {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    const [hospRes, stockRes, resRes, sightRes] = await Promise.all([
      sb.from('hospitals').select('*').order('name', { ascending: true }).limit(2000),
      sb.from('hospital_asv_stock').select('*'),
      sb.from('rescuers').select('*').eq('is_verified', true),
      sb.from('snake_sightings').select('*').order('sighted_at', { ascending: false }).limit(50),
    ]);

    const payload: RemoteStatePayload = {};

    if (!hospRes.error && hospRes.data && hospRes.data.length > 0) {
      const stockByHosp = new Map<string, HospitalAsvEntry[]>();
      if (!stockRes.error && stockRes.data) {
        for (const row of stockRes.data as Array<{
          hospital_id: string;
          category_id: string;
          status: AsvStatus;
          vials_count: number | null;
          confirmed_at: string | null;
          updated_by_staff_id: string | null;
          verification_source: VerificationSource;
        }>) {
          const arr = stockByHosp.get(row.hospital_id) || [];
          arr.push({
            categoryId: row.category_id,
            status: row.status,
            vialsCount: row.vials_count,
            confirmedAt: row.confirmed_at,
            updatedById: row.updated_by_staff_id || '',
            verificationSource: row.verification_source,
          });
          stockByHosp.set(row.hospital_id, arr);
        }
      }

      payload.hospitals = (
        hospRes.data as Array<{
          id: string;
          name: string;
          district: string;
          taluka: string | null;
          address: string;
          facility_type: FacilityType;
          phone: string;
          emergency_phone: string | null;
          latitude: number;
          longitude: number;
          treats_snakebite: boolean;
          is_verified: boolean;
          on_government_list: boolean;
          has_icu_ventilator: boolean;
          asv_status: AsvStatus;
          vials_in_stock: number | null;
          last_confirmed_at: string | null;
          last_confirmed_by: string | null;
          verification_source: VerificationSource;
          update_model: UpdateModel;
          notes: string | null;
        }>
      ).map((h) => ({
        id: h.id,
        name: h.name,
        district: h.district,
        taluka: h.taluka || '',
        address: h.address,
        facilityType: h.facility_type,
        phone: h.phone,
        emergencyPhone: h.emergency_phone || undefined,
        latitude: h.latitude,
        longitude: h.longitude,
        treatsSnakebite: h.treats_snakebite,
        isVerified: h.is_verified,
        onGovernmentList: h.on_government_list,
        hasIcuVentilator: h.has_icu_ventilator,
        asvStatus: h.asv_status,
        vialsInStock: h.vials_in_stock,
        lastConfirmedAt: h.last_confirmed_at,
        lastConfirmedBy: h.last_confirmed_by || '',
        verificationSource: h.verification_source,
        updateModel: h.update_model,
        categoryStock: stockByHosp.get(h.id) || [],
        notes: h.notes || '',
      }));
    }

    if (!resRes.error && resRes.data && resRes.data.length > 0) {
      payload.rescuers = (
        resRes.data as Array<{
          id: string;
          full_name: string;
          phone: string;
          district: string;
          taluka: string | null;
          latitude: number;
          longitude: number;
          certification_id: string | null;
          is_verified: boolean;
          is_available: boolean;
          completed_rescues: number;
        }>
      ).map((r) => ({
        id: r.id,
        fullName: r.full_name,
        phone: r.phone,
        district: r.district,
        taluka: r.taluka || '',
        latitude: r.latitude,
        longitude: r.longitude,
        certificationId: r.certification_id || '',
        isVerified: r.is_verified,
        isAvailable: r.is_available,
        completedRescues: r.completed_rescues,
      }));
    }

    if (!sightRes.error && sightRes.data && sightRes.data.length > 0) {
      payload.sightings = (
        sightRes.data as Array<{
          id: string;
          species_hint: string | null;
          district: string;
          location_label: string;
          latitude: number | null;
          longitude: number | null;
          habitat: string | null;
          notes: string | null;
          photo_url: string | null;
          sighted_at: string;
          reported_at: string;
        }>
      ).map((s) => ({
        id: s.id,
        speciesHint: s.species_hint || 'Unknown / Unsure',
        district: s.district,
        locationLabel: s.location_label,
        latitude: s.latitude,
        longitude: s.longitude,
        habitat: s.habitat || '',
        notes: s.notes || '',
        photoUri: s.photo_url,
        sightedAt: s.sighted_at,
        reportedAt: s.reported_at,
      }));
    }

    return payload;
  } catch {
    return null;
  }
};
