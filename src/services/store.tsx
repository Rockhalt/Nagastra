import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as Network from 'expo-network';
import {
  AsvCategory,
  AsvStatus,
  AsvUpdateLog,
  BiteLog,
  BiteSite,
  Coordinates,
  EmergencyReport,
  FacilityType,
  Hospital,
  HospitalStaff,
  RescueRequest,
  Rescuer,
  SnakeSighting,
  UpdateModel,
  UserAccount,
  VerificationSource,
} from '../types';
import {
  INITIAL_ASV_CATEGORIES,
  INITIAL_EMERGENCY_REPORTS,
  INITIAL_HOSPITALS,
  INITIAL_RESCUE_REQUESTS,
  INITIAL_RESCUERS,
  INITIAL_SIGHTINGS,
  INITIAL_STAFF,
  INITIAL_UPDATE_HISTORY,
} from '../data/seed';
import {
  applyOverdueRule,
  loadActiveUserId,
  loadBiteLog,
  loadBiteTimerStart,
  loadCachedSnapshot,
  saveActiveUserId,
  saveBiteLog,
  saveBiteTimerStart,
  saveCachedSnapshot,
} from './storage';
import {
  DEFAULT_COORDS,
  haversineKm,
  requestCurrentLocation,
  reverseGeocodeCoords,
} from './geo';
import { getSupabase, isSupabaseConfigured } from './supabase';
import {
  appendSyncOp,
  checkInternetReachable,
  flushSyncQueue,
  loadSyncQueue,
  pullRemoteState,
  SyncOperation,
} from './sync';

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

interface StoreContextValue {
  // Hydration & live internet sync
  isReady: boolean;
  isOfflineCached: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  supabaseEnabled: boolean;
  lastSyncedAt: string;
  syncNow: () => Promise<void>;

  // GPS + live online reverse-geocoded address
  coords: Coordinates;
  resolvedAddress: string | null;
  isLocating: boolean;
  refreshLocation: () => Promise<Coordinates>;

  // Emergency & Bite Timer + Symptom Log for Doctor Summary
  biteTimerStart: number | null;
  startBiteTimer: () => void;
  stopBiteTimer: () => void;
  biteLog: BiteLog;
  setBiteSite: (site: BiteSite | null) => void;
  toggleBiteSymptom: (symptomId: string) => void;
  setBiteNotes: (notes: string) => void;
  clearBiteLog: () => void;
  emergencyModalOpen: boolean;
  openEmergencyModal: () => void;
  closeEmergencyModal: () => void;
  logEmergencyEvent: (called112: boolean, hospitalId?: string | null, notes?: string) => void;
  resolveEmergencyReport: (reportId: string) => void;

  // Domain Data
  hospitals: Hospital[];
  asvCategories: AsvCategory[];
  hospitalStaff: HospitalStaff[];
  updateHistory: AsvUpdateLog[];
  rescuers: Rescuer[];
  rescueRequests: RescueRequest[];
  sightings: SnakeSighting[];
  emergencyReports: EmergencyReport[];

  // Actions: Hospitals & ASV (Self-update + Admin-verified + 24h rule)
  updateHospitalAsv: (params: {
    hospitalId: string;
    categoryId: string;
    status: AsvStatus;
    vialsCount: number | null;
    updatedById: string;
    updatedByName: string;
    verificationSource: VerificationSource;
    notes?: string;
  }) => void;
  addHospital: (params: {
    name: string;
    district: string;
    taluka: string;
    address: string;
    phone: string;
    facilityType: FacilityType;
    onGovernmentList: boolean;
    hasIcuVentilator: boolean;
    updateModel: UpdateModel;
  }) => void;
  toggleHospitalVerified: (hospitalId: string) => void;
  runOverdueCheck: () => number;

  // Actions: Rescuer & Rescue Request Loop
  toggleRescuerVerified: (rescuerId: string) => void;
  createRescueRequest: (params: {
    callerName: string;
    callerPhone: string;
    district: string;
    locationLabel: string;
    description: string;
    preferredRescuerId?: string;
  }) => RescueRequest;
  acceptRescueRequest: (requestId: string) => void;
  declineRescueRequestAndReroute: (requestId: string) => void;
  completeRescueRequest: (requestId: string) => void;

  // Actions: Sightings
  addSighting: (params: {
    speciesHint: string;
    district: string;
    locationLabel: string;
    habitat: string;
    notes: string;
    photoUri: string | null;
    sightedAt: string;
  }) => SnakeSighting;

  // Actions: Normal User (Citizen) Auth & Profile (Supabase Auth + offline fallback)
  users: UserAccount[];
  activeUser: UserAccount | null;
  sessionRemovedNotice: boolean;
  clearSessionRemovedNotice: () => void;
  loginUser: (
    phone: string,
    pin: string
  ) => Promise<{ ok: boolean; error?: 'invalid_creds' | 'cloud_error'; message?: string }>;
  registerUser: (params: {
    fullName: string;
    phone: string;
    email?: string;
    district: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    pin: string;
  }) => Promise<{
    ok: boolean;
    error?: 'invalid_phone' | 'pin_short' | 'phone_exists' | 'email_confirm_required' | 'cloud_error';
    message?: string;
  }>;
  updateUserProfile: (params: {
    fullName: string;
    email?: string;
    district: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
  }) => void;
  logoutUser: () => void;

  // Actions: Auth (Demo local + ready for Supabase Auth)
  activeStaff: HospitalStaff | null;
  loginStaff: (staffCode: string, pin: string) => boolean;
  logoutStaff: () => void;
  isAdminAuthed: boolean;
  loginAdmin: (pin: string) => boolean;
  logoutAdmin: () => void;
}

const normalizeHospitalKey = (h: Hospital): string => {
  const nameKey = h.name
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]/g, '')
    .replace(/(.)\1+/g, '$1');
  return `${nameKey}_${h.latitude.toFixed(2)}_${h.longitude.toFixed(2)}`;
};

/**
 * Merge live remote (or cached) hospitals with bundled INITIAL_HOSPITALS so:
 *  - Remote Supabase rows ALWAYS win for live ASV stock updates & UUIDs
 *  - Newly bundled offline hospitals (e.g., 900 Dahanu–Churchgate entries) are
 *    NEVER wiped out just because Supabase still holds an older/smaller seed.
 */
const mergeWithSeedHospitals = (primary: Hospital[], seed: Hospital[]): Hospital[] => {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const merged: Hospital[] = [];

  for (const h of primary) {
    seenIds.add(h.id);
    seenKeys.add(normalizeHospitalKey(h));
    merged.push(h);
  }
  for (const h of seed) {
    const key = normalizeHospitalKey(h);
    if (!seenIds.has(h.id) && !seenKeys.has(key)) {
      seenIds.add(h.id);
      seenKeys.add(key);
      merged.push(h);
    }
  }
  return merged;
};

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isReady, setIsReady] = useState(false);
  const [isOfflineCached, setIsOfflineCached] = useState(true);
  const [isOnline, setIsOnline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(new Date().toISOString());

  const [coords, setCoords] = useState<Coordinates>(DEFAULT_COORDS);
  const [resolvedAddress, setResolvedAddress] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const [biteTimerStart, setBiteTimerStart] = useState<number | null>(null);
  const [biteLog, setBiteLog] = useState<BiteLog>({ biteSite: null, symptoms: [], notes: '' });
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);

  const [hospitals, setHospitals] = useState<Hospital[]>(INITIAL_HOSPITALS);
  const [asvCategories, setAsvCategories] = useState<AsvCategory[]>(INITIAL_ASV_CATEGORIES);
  const [hospitalStaff, setHospitalStaff] = useState<HospitalStaff[]>(INITIAL_STAFF);
  const [updateHistory, setUpdateHistory] = useState<AsvUpdateLog[]>(INITIAL_UPDATE_HISTORY);
  const [rescuers, setRescuers] = useState<Rescuer[]>(INITIAL_RESCUERS);
  const [rescueRequests, setRescueRequests] = useState<RescueRequest[]>(INITIAL_RESCUE_REQUESTS);
  const [sightings, setSightings] = useState<SnakeSighting[]>(INITIAL_SIGHTINGS);
  const [emergencyReports, setEmergencyReports] = useState<EmergencyReport[]>(INITIAL_EMERGENCY_REPORTS);

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [activeUser, setActiveUser] = useState<UserAccount | null>(null);
  const [sessionRemovedNotice, setSessionRemovedNotice] = useState(false);
  const [activeStaff, setActiveStaff] = useState<HospitalStaff | null>(null);
  const [isAdminAuthed, setIsAdminAuthed] = useState(false);

  // Hydrate offline snapshot + apply automatic 24-hour overdue rule
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [cached, savedTimer, savedUserId, savedBiteLog] = await Promise.all([
        loadCachedSnapshot(),
        loadBiteTimerStart(),
        loadActiveUserId(),
        loadBiteLog(),
      ]);
      if (!mounted) return;

      if (savedBiteLog) {
        setBiteLog(savedBiteLog);
      }

      if (savedTimer) {
        setBiteTimerStart(savedTimer);
      }

      const loadedUsers = (cached?.users || []).filter((u) => u.id !== 'user-demo-1');
      setUsers(loadedUsers);
      if (savedUserId && savedUserId !== 'user-demo-1') {
        const found = loadedUsers.find((u) => u.id === savedUserId);
        if (found) setActiveUser(found);
      } else if (savedUserId === 'user-demo-1') {
        saveActiveUserId(null);
      }

      if (cached) {
        // Merge any newly added seed hospitals/staff/rescuers (e.g., Dahanu–Churchgate expansion)
        // while keeping live Supabase UUIDs & saved updates winning over seed entries.
        const mergedHospitals = mergeWithSeedHospitals(cached.hospitals, INITIAL_HOSPITALS);
        const existingStaffIds = new Set(cached.hospitalStaff.map((s) => s.id));
        const mergedStaff = [
          ...cached.hospitalStaff,
          ...INITIAL_STAFF.filter((s) => !existingStaffIds.has(s.id)),
        ];
        const existingRescuerIds = new Set(cached.rescuers.map((r) => r.id));
        const mergedRescuers = [
          ...cached.rescuers,
          ...INITIAL_RESCUERS.filter((r) => !existingRescuerIds.has(r.id)),
        ];

        const { updated } = applyOverdueRule(mergedHospitals);
        setHospitals(updated);
        setAsvCategories(cached.asvCategories);
        setHospitalStaff(mergedStaff);
        setUpdateHistory(cached.updateHistory);
        setRescuers(mergedRescuers);
        setRescueRequests(cached.rescueRequests);
        setSightings(cached.sightings);
        setEmergencyReports(cached.emergencyReports);
        setLastSyncedAt(cached.lastSyncedAt);
      } else {
        const { updated } = applyOverdueRule(INITIAL_HOSPITALS);
        setHospitals(updated);
      }
      setIsOfflineCached(true);
      setIsReady(true);

      // Soft background GPS fetch (never blocks offline first paint)
      const [initialOnline, queued, pos] = await Promise.all([
        checkInternetReachable(),
        loadSyncQueue(),
        requestCurrentLocation(),
      ]);
      if (!mounted) return;
      setIsOnline(initialOnline);
      setPendingSyncCount(queued.length);
      setCoords(pos);
      if (initialOnline && pos.source === 'gps') {
        reverseGeocodeCoords(pos).then((addr) => {
          if (mounted && addr) setResolvedAddress(addr);
        });
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Persist offline snapshot on domain mutations (debounced so 900 hospitals never block taps)
  const hasHydratedRef = React.useRef(false);
  useEffect(() => {
    if (!isReady) return;
    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      const synced = new Date().toISOString();
      saveCachedSnapshot({
        hospitals,
        asvCategories,
        hospitalStaff,
        updateHistory,
        rescuers,
        rescueRequests,
        sightings,
        emergencyReports,
        users,
        lastSyncedAt: synced,
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    isReady,
    hospitals,
    asvCategories,
    hospitalStaff,
    updateHistory,
    rescuers,
    rescueRequests,
    sightings,
    emergencyReports,
    users,
  ]);

  // NOTE: 1-second timer ticking is isolated in useElapsedSeconds() so StoreContext
  // NEVER re-renders the entire app every second.

  const clearSessionRemovedNotice = useCallback(() => setSessionRemovedNotice(false), []);

  const isUuidVal = (val: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

  const forceClearDeletedUser = useCallback((deletedId: string) => {
    const sb = getSupabase();
    if (sb) {
      sb.auth.signOut({ scope: 'local' }).catch(() => {});
    }
    setActiveUser(null);
    setUsers((prev) => prev.filter((u) => u.id !== deletedId));
    saveActiveUserId(null);
    setSessionRemovedNotice(true);
  }, []);

  /**
   * Verifies directly with the Supabase server that the currently signed-in cloud user
   * still exists in BOTH auth.users and public.user_profiles.
   * Does NOT log users out when offline or on transient network timeouts.
   */
  const verifyActiveSession = useCallback(async () => {
    if (!isSupabaseConfigured || !activeUser || !isUuidVal(activeUser.id)) return;
    const online = await checkInternetReachable();
    if (!online) return;
    const sb = getSupabase();
    if (!sb) return;

    try {
      const { data, error } = await sb.auth.getUser();
      if (error) {
        const msg = (error.message || '').toLowerCase();
        const status = (error as { status?: number }).status;
        const definitiveInvalid =
          status === 401 ||
          status === 403 ||
          status === 404 ||
          msg.includes('user from sub claim') ||
          msg.includes('does not exist') ||
          msg.includes('not found') ||
          msg.includes('invalid jwt') ||
          msg.includes('session_not_found') ||
          msg.includes('auth session missing');
        if (definitiveInvalid) {
          forceClearDeletedUser(activeUser.id);
        }
        return;
      }

      if (!data.user || data.user.id !== activeUser.id) {
        forceClearDeletedUser(activeUser.id);
        return;
      }

      // Also verify the user's profile row still exists in public.user_profiles
      const { data: prof, error: profErr } = await sb
        .from('user_profiles')
        .select('id')
        .eq('id', activeUser.id)
        .maybeSingle();

      if (!profErr && !prof) {
        forceClearDeletedUser(activeUser.id);
      }
    } catch {
      // Transient network drop — keep user signed in offline
    }
  }, [activeUser, forceClearDeletedUser]);

  const syncNow = useCallback(async () => {
    const online = await checkInternetReachable();
    setIsOnline(online);
    if (!online) return;

    setIsSyncing(true);
    try {
      // Verify active user still exists in Supabase before syncing
      await verifyActiveSession();

      // Refresh online reverse-geocoded address when connected
      if (coords.source === 'gps') {
        reverseGeocodeCoords(coords).then((addr) => {
          if (addr) setResolvedAddress(addr);
        });
      }

      if (isSupabaseConfigured) {
        const { remaining } = await flushSyncQueue();
        setPendingSyncCount(remaining.length);

        const remote = await pullRemoteState();
        if (remote) {
          if (remote.hospitals && remote.hospitals.length > 0) {
            const merged = mergeWithSeedHospitals(remote.hospitals, INITIAL_HOSPITALS);
            const { updated } = applyOverdueRule(merged);
            setHospitals(updated);
          }
          if (remote.rescuers && remote.rescuers.length > 0) {
            setRescuers(remote.rescuers);
          }
          if (remote.sightings && remote.sightings.length > 0) {
            setSightings(remote.sightings);
          }
          setLastSyncedAt(new Date().toISOString());
        }
      } else {
        setLastSyncedAt(new Date().toISOString());
      }
    } finally {
      setIsSyncing(false);
    }
  }, [coords, verifyActiveSession]);

  // Listen for live internet connectivity changes (auto-sync when reconnecting)
  useEffect(() => {
    const subscription = Network.addNetworkStateListener((state) => {
      const reachable = Boolean(state.isConnected) && state.isInternetReachable !== false;
      setIsOnline((prev) => {
        if (!prev && reachable) {
          syncNow().catch(() => {});
        }
        return reachable;
      });
    });
    return () => {
      subscription.remove();
    };
  }, [syncNow]);

  // Trigger initial sync once hydrated & online
  useEffect(() => {
    if (isReady && isOnline && isSupabaseConfigured) {
      syncNow().catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, isOnline]);

  // Continuously verify cloud user still exists (on foreground resume & every 30s online)
  useEffect(() => {
    if (!isReady || !isSupabaseConfigured || !activeUser || !isUuidVal(activeUser.id)) return;

    verifyActiveSession().catch(() => {});

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        verifyActiveSession().catch(() => {});
      }
    });

    const intervalId = setInterval(() => {
      verifyActiveSession().catch(() => {});
    }, 30000);

    return () => {
      appStateSub.remove();
      clearInterval(intervalId);
    };
  }, [isReady, activeUser, verifyActiveSession]);

  const queueAndMaybeSync = useCallback((op: SyncOperation) => {
    appendSyncOp(op).then((nextQueue) => {
      setPendingSyncCount(nextQueue.length);
      if (isSupabaseConfigured) {
        checkInternetReachable().then((online) => {
          setIsOnline(online);
          if (online) {
            flushSyncQueue().then(({ remaining }) => {
              setPendingSyncCount(remaining.length);
              if (remaining.length < nextQueue.length) {
                setLastSyncedAt(new Date().toISOString());
              }
            });
          }
        });
      }
    });
  }, []);

  const refreshLocation = useCallback(async () => {
    setIsLocating(true);
    const next = await requestCurrentLocation();
    setCoords(next);
    const online = await checkInternetReachable();
    setIsOnline(online);
    if (online && next.source === 'gps') {
      const addr = await reverseGeocodeCoords(next);
      if (addr) setResolvedAddress(addr);
    }
    setIsLocating(false);
    return next;
  }, []);

  const startBiteTimer = useCallback(() => {
    const now = Date.now();
    setBiteTimerStart(now);
    saveBiteTimerStart(now);
  }, []);

  const stopBiteTimer = useCallback(() => {
    setBiteTimerStart(null);
    saveBiteTimerStart(null);
  }, []);

  const setBiteSite = useCallback((site: BiteSite | null) => {
    setBiteLog((prev) => {
      const next: BiteLog = { ...prev, biteSite: prev.biteSite === site ? null : site };
      saveBiteLog(next);
      return next;
    });
  }, []);

  const toggleBiteSymptom = useCallback((symptomId: string) => {
    setBiteLog((prev) => {
      const exists = prev.symptoms.some((s) => s.id === symptomId);
      const symptoms = exists
        ? prev.symptoms.filter((s) => s.id !== symptomId)
        : [...prev.symptoms, { id: symptomId, notedAt: new Date().toISOString() }];
      const next: BiteLog = { ...prev, symptoms };
      saveBiteLog(next);
      return next;
    });
  }, []);

  const setBiteNotes = useCallback((notes: string) => {
    setBiteLog((prev) => {
      const next: BiteLog = { ...prev, notes };
      saveBiteLog(next);
      return next;
    });
  }, []);

  const clearBiteLog = useCallback(() => {
    const empty: BiteLog = { biteSite: null, symptoms: [], notes: '' };
    setBiteLog(empty);
    saveBiteLog(empty);
  }, []);

  const logEmergencyEvent = useCallback(
    (called112: boolean, hospitalId: string | null = null, notes = '') => {
      const report: EmergencyReport = {
        id: uid('emg'),
        userId: activeUser?.id ?? null,
        district: activeUser?.district || 'Pune',
        latitude: coords.latitude,
        longitude: coords.longitude,
        biteTimestamp: biteTimerStart ? new Date(biteTimerStart).toISOString() : new Date().toISOString(),
        called112,
        selectedHospitalId: hospitalId,
        notes: notes || (called112 ? '112 emergency dial initiated from SOS button.' : 'Emergency mode opened.'),
        resolved: false,
        createdAt: new Date().toISOString(),
      };
      setEmergencyReports((prev) => [report, ...prev]);

      queueAndMaybeSync({
        id: uid('op'),
        kind: 'emergency_create',
        createdAt: report.createdAt,
        payload: {
          district: report.district,
          latitude: report.latitude,
          longitude: report.longitude,
          biteTimestamp: report.biteTimestamp,
          called112: report.called112,
          notes: report.notes,
        },
      });
    },
    [activeUser, biteTimerStart, coords, queueAndMaybeSync]
  );

  const resolveEmergencyReport = useCallback((reportId: string) => {
    setEmergencyReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, resolved: true } : r)));
  }, []);

  const updateHospitalAsv = useCallback(
    (params: {
      hospitalId: string;
      categoryId: string;
      status: AsvStatus;
      vialsCount: number | null;
      updatedById: string;
      updatedByName: string;
      verificationSource: VerificationSource;
      notes?: string;
    }) => {
      const nowIso = new Date().toISOString();
      let prevStatus: AsvStatus | null = null;
      let targetHospitalName = '';

      setHospitals((prev) =>
        prev.map((h) => {
          if (h.id !== params.hospitalId) return h;
          prevStatus = h.asvStatus;
          targetHospitalName = h.name;

          const existingIdx = h.categoryStock.findIndex((c) => c.categoryId === params.categoryId);
          const nextEntry = {
            categoryId: params.categoryId,
            status: params.status,
            vialsCount: params.vialsCount,
            confirmedAt: nowIso,
            updatedById: params.updatedById,
            verificationSource: params.verificationSource,
          };
          const nextStock =
            existingIdx >= 0
              ? h.categoryStock.map((c, idx) => (idx === existingIdx ? nextEntry : c))
              : [...h.categoryStock, nextEntry];

          // Promote overall hospital status if polyvalent_asv or any update changes it
          const isPrimary = params.categoryId === 'polyvalent_asv' || h.categoryStock.length === 0;
          return {
            ...h,
            asvStatus: isPrimary ? params.status : h.asvStatus,
            vialsInStock: isPrimary ? params.vialsCount : h.vialsInStock,
            lastConfirmedAt: nowIso,
            lastConfirmedBy: `${params.updatedByName} (${params.updatedById})`,
            verificationSource: params.verificationSource,
            categoryStock: nextStock,
            isVerified: true,
          };
        })
      );

      const newLog: AsvUpdateLog = {
        id: uid('log'),
        hospitalId: params.hospitalId,
        hospitalName: targetHospitalName || params.hospitalId,
        categoryId: params.categoryId,
        previousStatus: prevStatus,
        newStatus: params.status,
        vialsCount: params.vialsCount,
        updatedById: params.updatedById,
        updatedByName: params.updatedByName,
        verificationSource: params.verificationSource,
        notes: params.notes || '',
        createdAt: nowIso,
      };
      setUpdateHistory((prev) => [newLog, ...prev]);
      setLastSyncedAt(nowIso);

      queueAndMaybeSync({
        id: uid('op'),
        kind: 'hospital_asv_update',
        createdAt: nowIso,
        payload: {
          hospitalId: params.hospitalId,
          hospitalName: targetHospitalName || params.hospitalId,
          categoryId: params.categoryId,
          previousStatus: prevStatus,
          status: params.status,
          vialsCount: params.vialsCount,
          updatedById: params.updatedById,
          updatedByName: params.updatedByName,
          verificationSource: params.verificationSource,
          notes: params.notes || '',
          confirmedAt: nowIso,
        },
      });
    },
    [queueAndMaybeSync]
  );

  const addHospital = useCallback(
    (params: {
      name: string;
      district: string;
      taluka: string;
      address: string;
      phone: string;
      facilityType: FacilityType;
      onGovernmentList: boolean;
      hasIcuVentilator: boolean;
      updateModel: UpdateModel;
    }) => {
      const created: Hospital = {
        id: uid('hosp'),
        name: params.name.trim(),
        district: params.district.trim(),
        taluka: params.taluka.trim(),
        address: params.address.trim(),
        facilityType: params.facilityType,
        phone: params.phone.trim(),
        latitude: coords.latitude + (Math.random() - 0.5) * 0.08,
        longitude: coords.longitude + (Math.random() - 0.5) * 0.08,
        treatsSnakebite: true,
        isVerified: params.onGovernmentList,
        onGovernmentList: params.onGovernmentList,
        hasIcuVentilator: params.hasIcuVentilator,
        asvStatus: 'not_reported',
        vialsInStock: null,
        lastConfirmedAt: null,
        lastConfirmedBy: '',
        verificationSource: params.onGovernmentList ? 'dho_nhm_list' : 'admin_verified',
        updateModel: params.updateModel,
        categoryStock: [],
        notes: 'Added via Nagastra Admin Dashboard.',
      };
      setHospitals((prev) => [created, ...prev]);
      setLastSyncedAt(new Date().toISOString());

      queueAndMaybeSync({
        id: uid('op'),
        kind: 'hospital_add',
        createdAt: new Date().toISOString(),
        payload: {
          name: created.name,
          district: created.district,
          taluka: created.taluka,
          address: created.address,
          phone: created.phone,
          latitude: created.latitude,
          longitude: created.longitude,
          facilityType: created.facilityType,
          onGovernmentList: created.onGovernmentList,
          hasIcuVentilator: created.hasIcuVentilator,
          updateModel: created.updateModel,
        },
      });
    },
    [coords, queueAndMaybeSync]
  );

  const toggleHospitalVerified = useCallback((hospitalId: string) => {
    setHospitals((prev) =>
      prev.map((h) => (h.id === hospitalId ? { ...h, isVerified: !h.isVerified } : h))
    );
  }, []);

  const runOverdueCheck = useCallback(() => {
    let flagged = 0;
    setHospitals((prev) => {
      const res = applyOverdueRule(prev);
      flagged = res.newlyFlagged;
      return res.updated;
    });
    setLastSyncedAt(new Date().toISOString());
    return flagged;
  }, []);

  const toggleRescuerVerified = useCallback((rescuerId: string) => {
    setRescuers((prev) =>
      prev.map((r) => (r.id === rescuerId ? { ...r, isVerified: !r.isVerified } : r))
    );
  }, []);

  const createRescueRequest = useCallback(
    (params: {
      callerName: string;
      callerPhone: string;
      district: string;
      locationLabel: string;
      description: string;
      preferredRescuerId?: string;
    }): RescueRequest => {
      const sorted = rescuers
        .filter((r) => r.isVerified && r.isAvailable)
        .sort(
          (a, b) =>
            haversineKm(coords.latitude, coords.longitude, a.latitude, a.longitude) -
            haversineKm(coords.latitude, coords.longitude, b.latitude, b.longitude)
        );
      const chosenId = params.preferredRescuerId || sorted[0]?.id || null;
      const nowIso = new Date().toISOString();

      const req: RescueRequest = {
        id: uid('req'),
        userId: activeUser?.id ?? null,
        callerName: params.callerName.trim(),
        callerPhone: params.callerPhone.trim(),
        district: params.district,
        locationLabel: params.locationLabel.trim(),
        latitude: coords.latitude,
        longitude: coords.longitude,
        description: params.description.trim(),
        assignedRescuerId: chosenId,
        attemptedRescuerIds: chosenId ? [chosenId] : [],
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setRescueRequests((prev) => [req, ...prev]);
      queueAndMaybeSync({
        id: uid('op'),
        kind: 'rescue_request_create',
        createdAt: req.createdAt,
        payload: {
          callerName: req.callerName,
          callerPhone: req.callerPhone,
          district: req.district,
          locationLabel: req.locationLabel,
          latitude: req.latitude,
          longitude: req.longitude,
          description: req.description,
          status: req.status,
        },
      });
      return req;
    },
    [activeUser, coords, queueAndMaybeSync, rescuers]
  );

  const acceptRescueRequest = useCallback((requestId: string) => {
    setRescueRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, status: 'accepted', updatedAt: new Date().toISOString() } : r
      )
    );
  }, []);

  // Matches flowchart decision node: Rescuer Accepts? -> No -> loop to next available verified rescuer
  const declineRescueRequestAndReroute = useCallback(
    (requestId: string) => {
      setRescueRequests((prev) =>
        prev.map((req) => {
          if (req.id !== requestId) return req;
          const nextCandidate = rescuers
            .filter((r) => r.isVerified && r.isAvailable && !req.attemptedRescuerIds.includes(r.id))
            .sort(
              (a, b) =>
                haversineKm(req.latitude, req.longitude, a.latitude, a.longitude) -
                haversineKm(req.latitude, req.longitude, b.latitude, b.longitude)
            )[0];

          if (nextCandidate) {
            return {
              ...req,
              assignedRescuerId: nextCandidate.id,
              attemptedRescuerIds: [...req.attemptedRescuerIds, nextCandidate.id],
              status: 'pending',
              updatedAt: new Date().toISOString(),
            };
          }
          return {
            ...req,
            status: 'declined',
            updatedAt: new Date().toISOString(),
          };
        })
      );
    },
    [rescuers]
  );

  const completeRescueRequest = useCallback((requestId: string) => {
    setRescueRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, status: 'completed', updatedAt: new Date().toISOString() } : r
      )
    );
  }, []);

  const addSighting = useCallback(
    (params: {
      speciesHint: string;
      district: string;
      locationLabel: string;
      habitat: string;
      notes: string;
      photoUri: string | null;
      sightedAt: string;
    }): SnakeSighting => {
      const s: SnakeSighting = {
        id: uid('sight'),
        userId: activeUser?.id ?? null,
        speciesHint: params.speciesHint || 'Unknown / Unsure',
        district: params.district,
        locationLabel: params.locationLabel.trim(),
        latitude: coords.latitude,
        longitude: coords.longitude,
        habitat: params.habitat.trim(),
        notes: params.notes.trim(),
        photoUri: params.photoUri,
        sightedAt: params.sightedAt,
        reportedAt: new Date().toISOString(),
      };
      setSightings((prev) => [s, ...prev]);

      queueAndMaybeSync({
        id: uid('op'),
        kind: 'sighting_create',
        createdAt: s.reportedAt,
        payload: {
          speciesHint: s.speciesHint,
          district: s.district,
          locationLabel: s.locationLabel,
          latitude: s.latitude,
          longitude: s.longitude,
          habitat: s.habitat,
          notes: s.notes,
          sightedAt: s.sightedAt,
        },
      });
      return s;
    },
    [activeUser, coords, queueAndMaybeSync]
  );

  const phoneToAuthEmail = (cleanedPhone: string) => `${cleanedPhone}@users.nagastra.app`;
  const resolveLoginAuthEmail = (identifier: string) => {
    const trimmed = identifier.trim();
    if (trimmed.includes('@')) return trimmed.toLowerCase();
    return phoneToAuthEmail(trimmed.replace(/\D/g, ''));
  };
  const isUuid = (val: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

  const loginUser = useCallback(
    async (
      identifier: string,
      pin: string
    ): Promise<{ ok: boolean; error?: 'invalid_creds' | 'cloud_error'; message?: string }> => {
      const trimmedId = identifier.trim();
      const cleaned = trimmedId.replace(/\D/g, '');
      const password = pin.trim();
      const sb = getSupabase();
      const online = isSupabaseConfigured ? await checkInternetReachable() : false;

      if (sb && online) {
        try {
          const authEmail = resolveLoginAuthEmail(trimmedId);
          const { data, error } = await sb.auth.signInWithPassword({
            email: authEmail,
            password,
          });
          if (!error && data.user) {
            const { data: prof } = await sb
              .from('user_profiles')
              .select('*')
              .eq('id', data.user.id)
              .maybeSingle();
            const meta = (data.user.user_metadata || {}) as Record<string, string | undefined>;
            const nowIso = new Date().toISOString();
            const cloudUser: UserAccount = {
              id: data.user.id,
              fullName: prof?.full_name || meta.full_name || 'Nagastra User',
              phone: prof?.phone || meta.phone || cleaned,
              email:
                prof?.email ||
                meta.email ||
                (data.user.email && !data.user.email.endsWith('@users.nagastra.app')
                  ? data.user.email
                  : ''),
              district: prof?.district || meta.district || 'Pune',
              emergencyContactName:
                prof?.emergency_contact_name || meta.emergency_contact_name || '',
              emergencyContactPhone:
                prof?.emergency_contact_phone || meta.emergency_contact_phone || '',
              pin: '',
              createdAt: prof?.created_at || data.user.created_at || nowIso,
              lastLoginAt: nowIso,
            };
            setActiveUser(cloudUser);
            setUsers((prev) => {
              const rest = prev.filter((u) => u.id !== cloudUser.id && u.phone !== cloudUser.phone);
              return [cloudUser, ...rest];
            });
            saveActiveUserId(cloudUser.id);
            return { ok: true };
          }
          return { ok: false, error: 'invalid_creds' };
        } catch (err) {
          return {
            ok: false,
            error: 'cloud_error',
            message: err instanceof Error ? err.message : String(err),
          };
        }
      }

      const matched = users.find((u) => {
        if (u.pin === '' || u.pin !== password) return false;
        if (trimmedId.includes('@')) {
          return (u.email || '').toLowerCase() === trimmedId.toLowerCase();
        }
        return cleaned.length > 0 && u.phone.replace(/\D/g, '') === cleaned;
      });
      if (!matched) return { ok: false, error: 'invalid_creds' };
      const nowIso = new Date().toISOString();
      const updatedUser: UserAccount = { ...matched, lastLoginAt: nowIso };
      setActiveUser(updatedUser);
      setUsers((prev) => prev.map((u) => (u.id === matched.id ? updatedUser : u)));
      saveActiveUserId(matched.id);
      return { ok: true };
    },
    [users]
  );

  const registerUser = useCallback(
    async (params: {
      fullName: string;
      phone: string;
      email?: string;
      district: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      pin: string;
    }): Promise<{
      ok: boolean;
      error?: 'invalid_phone' | 'pin_short' | 'phone_exists' | 'email_confirm_required' | 'cloud_error';
      message?: string;
    }> => {
      const cleaned = params.phone.replace(/\D/g, '');
      const password = params.pin.trim();
      if (cleaned.length < 10) return { ok: false, error: 'invalid_phone' };
      if (password.length < 6) return { ok: false, error: 'pin_short' };

      const sb = getSupabase();
      const online = isSupabaseConfigured ? await checkInternetReachable() : false;

      if (sb && online) {
        try {
          const rawEmail = params.email?.trim().toLowerCase() || '';
          const authEmail = rawEmail.includes('@') ? rawEmail : phoneToAuthEmail(cleaned);
          const { data, error } = await sb.auth.signUp({
            email: authEmail,
            password,
            options: {
              data: {
                full_name: params.fullName.trim(),
                phone: cleaned,
                email: rawEmail,
                district: params.district,
                emergency_contact_name: params.emergencyContactName?.trim() || '',
                emergency_contact_phone: params.emergencyContactPhone?.replace(/\D/g, '') || '',
              },
            },
          });

          if (error) {
            if (error.message.toLowerCase().includes('already')) {
              return { ok: false, error: 'phone_exists' };
            }
            return { ok: false, error: 'cloud_error', message: error.message };
          }

          if (data.user && !data.session) {
            // Supabase "Confirm email" is enabled; user exists in auth.users
            return { ok: false, error: 'email_confirm_required' };
          }

          if (data.user) {
            const nowIso = new Date().toISOString();
            const profileRow = {
              id: data.user.id,
              full_name: params.fullName.trim(),
              phone: cleaned,
              email: params.email?.trim() || null,
              district: params.district,
              emergency_contact_name: params.emergencyContactName?.trim() || '',
              emergency_contact_phone: params.emergencyContactPhone?.replace(/\D/g, '') || '',
              updated_at: nowIso,
            };
            const { error: profErr } = await sb.from('user_profiles').upsert(profileRow, {
              onConflict: 'id',
            });
            if (profErr) {
              return { ok: false, error: 'cloud_error', message: profErr.message };
            }

            const cloudUser: UserAccount = {
              id: data.user.id,
              fullName: profileRow.full_name,
              phone: profileRow.phone,
              email: profileRow.email || '',
              district: profileRow.district,
              emergencyContactName: profileRow.emergency_contact_name,
              emergencyContactPhone: profileRow.emergency_contact_phone,
              pin: '',
              createdAt: nowIso,
              lastLoginAt: nowIso,
            };
            setUsers((prev) => {
              const rest = prev.filter((u) => u.id !== cloudUser.id && u.phone !== cloudUser.phone);
              return [cloudUser, ...rest];
            });
            setActiveUser(cloudUser);
            saveActiveUserId(cloudUser.id);
            setLastSyncedAt(nowIso);
            return { ok: true };
          }
        } catch (err) {
          return {
            ok: false,
            error: 'cloud_error',
            message: err instanceof Error ? err.message : String(err),
          };
        }
      }

      // Offline fallback (no internet or Supabase not configured)
      if (users.some((u) => u.phone.replace(/\D/g, '') === cleaned)) {
        return { ok: false, error: 'phone_exists' };
      }
      const nowIso = new Date().toISOString();
      const created: UserAccount = {
        id: uid('user'),
        fullName: params.fullName.trim(),
        phone: cleaned,
        email: params.email?.trim() || '',
        district: params.district,
        emergencyContactName: params.emergencyContactName?.trim() || '',
        emergencyContactPhone: params.emergencyContactPhone?.replace(/\D/g, '') || '',
        pin: password,
        createdAt: nowIso,
        lastLoginAt: nowIso,
      };
      setUsers((prev) => [created, ...prev]);
      setActiveUser(created);
      saveActiveUserId(created.id);
      return { ok: true };
    },
    [users]
  );

  const updateUserProfile = useCallback(
    (params: {
      fullName: string;
      email?: string;
      district: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
    }) => {
      if (!activeUser) return;
      const updated: UserAccount = {
        ...activeUser,
        fullName: params.fullName.trim(),
        email: params.email?.trim() || '',
        district: params.district,
        emergencyContactName: params.emergencyContactName?.trim() || '',
        emergencyContactPhone: params.emergencyContactPhone?.replace(/\D/g, '') || '',
      };
      setActiveUser(updated);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));

      const sb = getSupabase();
      if (sb && isUuid(updated.id)) {
        sb.from('user_profiles')
          .upsert(
            {
              id: updated.id,
              full_name: updated.fullName,
              phone: updated.phone,
              email: updated.email || null,
              district: updated.district,
              emergency_contact_name: updated.emergencyContactName || '',
              emergency_contact_phone: updated.emergencyContactPhone || '',
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id' }
          )
          .then(({ error }) => {
            if (!error) setLastSyncedAt(new Date().toISOString());
          });
      }
    },
    [activeUser]
  );

  const logoutUser = useCallback(() => {
    const sb = getSupabase();
    if (sb) {
      sb.auth.signOut().catch(() => {});
    }
    setActiveUser(null);
    saveActiveUserId(null);
  }, []);

  const loginStaff = useCallback(
    (staffCode: string, pin: string) => {
      const matched = hospitalStaff.find(
        (s) => s.staffCode.toUpperCase() === staffCode.trim().toUpperCase() && s.pin === pin.trim() && s.isActive
      );
      if (!matched) return false;
      const nowIso = new Date().toISOString();
      setActiveStaff({ ...matched, lastLoginAt: nowIso });
      setHospitalStaff((prev) =>
        prev.map((s) => (s.id === matched.id ? { ...s, lastLoginAt: nowIso } : s))
      );
      return true;
    },
    [hospitalStaff]
  );

  const logoutStaff = useCallback(() => setActiveStaff(null), []);

  const loginAdmin = useCallback((pin: string) => {
    if (pin.trim() === '2026') {
      setIsAdminAuthed(true);
      return true;
    }
    return false;
  }, []);

  const logoutAdmin = useCallback(() => setIsAdminAuthed(false), []);
  const openEmergencyModal = useCallback(() => setEmergencyModalOpen(true), []);
  const closeEmergencyModal = useCallback(() => setEmergencyModalOpen(false), []);

  const contextValue = React.useMemo<StoreContextValue>(
    () => ({
      isReady,
      isOfflineCached,
      isOnline,
      isSyncing,
      pendingSyncCount,
      supabaseEnabled: isSupabaseConfigured,
      lastSyncedAt,
      syncNow,
      coords,
      resolvedAddress,
      isLocating,
      refreshLocation,
      biteTimerStart,
      startBiteTimer,
      stopBiteTimer,
      biteLog,
      setBiteSite,
      toggleBiteSymptom,
      setBiteNotes,
      clearBiteLog,
      emergencyModalOpen,
      openEmergencyModal,
      closeEmergencyModal,
      logEmergencyEvent,
      resolveEmergencyReport,
      hospitals,
      asvCategories,
      hospitalStaff,
      updateHistory,
      rescuers,
      rescueRequests,
      sightings,
      emergencyReports,
      updateHospitalAsv,
      addHospital,
      toggleHospitalVerified,
      runOverdueCheck,
      toggleRescuerVerified,
      createRescueRequest,
      acceptRescueRequest,
      declineRescueRequestAndReroute,
      completeRescueRequest,
      addSighting,
      users,
      activeUser,
      sessionRemovedNotice,
      clearSessionRemovedNotice,
      loginUser,
      registerUser,
      updateUserProfile,
      logoutUser,
      activeStaff,
      loginStaff,
      logoutStaff,
      isAdminAuthed,
      loginAdmin,
      logoutAdmin,
    }),
    [
      isReady,
      isOfflineCached,
      isOnline,
      isSyncing,
      pendingSyncCount,
      lastSyncedAt,
      syncNow,
      coords,
      resolvedAddress,
      isLocating,
      refreshLocation,
      biteTimerStart,
      startBiteTimer,
      stopBiteTimer,
      biteLog,
      setBiteSite,
      toggleBiteSymptom,
      setBiteNotes,
      clearBiteLog,
      emergencyModalOpen,
      openEmergencyModal,
      closeEmergencyModal,
      logEmergencyEvent,
      resolveEmergencyReport,
      hospitals,
      asvCategories,
      hospitalStaff,
      updateHistory,
      rescuers,
      rescueRequests,
      sightings,
      emergencyReports,
      updateHospitalAsv,
      addHospital,
      toggleHospitalVerified,
      runOverdueCheck,
      toggleRescuerVerified,
      createRescueRequest,
      acceptRescueRequest,
      declineRescueRequestAndReroute,
      completeRescueRequest,
      addSighting,
      users,
      activeUser,
      sessionRemovedNotice,
      clearSessionRemovedNotice,
      loginUser,
      registerUser,
      updateUserProfile,
      logoutUser,
      activeStaff,
      loginStaff,
      logoutStaff,
      isAdminAuthed,
      loginAdmin,
      logoutAdmin,
    ]
  );

  return <StoreContext.Provider value={contextValue}>{children}</StoreContext.Provider>;
};

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
};

/**
 * Isolated 1-second bite timer hook so ticking ONLY re-renders the tiny timer display
 * instead of invalidating StoreContext and re-rendering all 900 hospitals & every tab.
 */
export const useElapsedSeconds = (biteTimerStart: number | null): number => {
  const [elapsed, setElapsed] = useState(() =>
    biteTimerStart ? Math.max(0, Math.floor((Date.now() - biteTimerStart) / 1000)) : 0
  );

  useEffect(() => {
    if (!biteTimerStart) {
      setElapsed(0);
      return;
    }
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - biteTimerStart) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [biteTimerStart]);

  return elapsed;
};
