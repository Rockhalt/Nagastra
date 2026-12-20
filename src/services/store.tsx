import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AsvCategory,
  AsvStatus,
  AsvUpdateLog,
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
  INITIAL_USERS,
} from '../data/seed';
import {
  applyOverdueRule,
  loadActiveUserId,
  loadBiteTimerStart,
  loadCachedSnapshot,
  saveActiveUserId,
  saveBiteTimerStart,
  saveCachedSnapshot,
} from './storage';
import { DEFAULT_COORDS, haversineKm, requestCurrentLocation } from './geo';
import { getSupabase, isSupabaseConfigured } from './supabase';

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

interface StoreContextValue {
  // Hydration & sync
  isReady: boolean;
  isOfflineCached: boolean;
  supabaseEnabled: boolean;
  lastSyncedAt: string;

  // GPS
  coords: Coordinates;
  isLocating: boolean;
  refreshLocation: () => Promise<Coordinates>;

  // Emergency & Bite Timer
  biteTimerStart: number | null;
  elapsedSeconds: number;
  startBiteTimer: () => void;
  stopBiteTimer: () => void;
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

  // Actions: Normal User (Citizen) Auth & Profile
  users: UserAccount[];
  activeUser: UserAccount | null;
  loginUser: (phone: string, pin: string) => boolean;
  registerUser: (params: {
    fullName: string;
    phone: string;
    email?: string;
    district: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    pin: string;
  }) => { ok: boolean; error?: 'invalid_phone' | 'pin_short' | 'phone_exists' };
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

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isReady, setIsReady] = useState(false);
  const [isOfflineCached, setIsOfflineCached] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(new Date().toISOString());

  const [coords, setCoords] = useState<Coordinates>(DEFAULT_COORDS);
  const [isLocating, setIsLocating] = useState(false);

  const [biteTimerStart, setBiteTimerStart] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);

  const [hospitals, setHospitals] = useState<Hospital[]>(INITIAL_HOSPITALS);
  const [asvCategories, setAsvCategories] = useState<AsvCategory[]>(INITIAL_ASV_CATEGORIES);
  const [hospitalStaff, setHospitalStaff] = useState<HospitalStaff[]>(INITIAL_STAFF);
  const [updateHistory, setUpdateHistory] = useState<AsvUpdateLog[]>(INITIAL_UPDATE_HISTORY);
  const [rescuers, setRescuers] = useState<Rescuer[]>(INITIAL_RESCUERS);
  const [rescueRequests, setRescueRequests] = useState<RescueRequest[]>(INITIAL_RESCUE_REQUESTS);
  const [sightings, setSightings] = useState<SnakeSighting[]>(INITIAL_SIGHTINGS);
  const [emergencyReports, setEmergencyReports] = useState<EmergencyReport[]>(INITIAL_EMERGENCY_REPORTS);

  const [users, setUsers] = useState<UserAccount[]>(INITIAL_USERS);
  const [activeUser, setActiveUser] = useState<UserAccount | null>(null);
  const [activeStaff, setActiveStaff] = useState<HospitalStaff | null>(null);
  const [isAdminAuthed, setIsAdminAuthed] = useState(false);

  // Hydrate offline snapshot + apply automatic 24-hour overdue rule
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [cached, savedTimer, savedUserId] = await Promise.all([
        loadCachedSnapshot(),
        loadBiteTimerStart(),
        loadActiveUserId(),
      ]);
      if (!mounted) return;

      if (savedTimer) {
        setBiteTimerStart(savedTimer);
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - savedTimer) / 1000)));
      }

      const loadedUsers = cached?.users && cached.users.length > 0 ? cached.users : INITIAL_USERS;
      setUsers(loadedUsers);
      if (savedUserId) {
        const found = loadedUsers.find((u) => u.id === savedUserId);
        if (found) setActiveUser(found);
      }

      if (cached) {
        // Merge any newly added seed hospitals/staff/rescuers (e.g., Mumbai additions)
        // without overwriting the user's saved updates or local records.
        const existingHospIds = new Set(cached.hospitals.map((h) => h.id));
        const mergedHospitals = [
          ...cached.hospitals,
          ...INITIAL_HOSPITALS.filter((h) => !existingHospIds.has(h.id)),
        ];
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
      requestCurrentLocation().then((pos) => {
        if (mounted) setCoords(pos);
      });
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Persist offline snapshot on any domain mutation
  useEffect(() => {
    if (!isReady) return;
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

  // Live 1-second emergency bite timer ticker
  useEffect(() => {
    if (!biteTimerStart) {
      setElapsedSeconds(0);
      return;
    }
    const tick = () => setElapsedSeconds(Math.max(0, Math.floor((Date.now() - biteTimerStart) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [biteTimerStart]);

  const refreshLocation = useCallback(async () => {
    setIsLocating(true);
    const next = await requestCurrentLocation();
    setCoords(next);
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
    setElapsedSeconds(0);
    saveBiteTimerStart(null);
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

      // Optional Supabase fire-and-forget sync
      const sb = getSupabase();
      if (sb) {
        sb.from('emergency_reports').insert({
          district: report.district,
          latitude: report.latitude,
          longitude: report.longitude,
          bite_timestamp: report.biteTimestamp,
          called_112: report.called112,
          notes: report.notes,
        }).then(() => setLastSyncedAt(new Date().toISOString()));
      }
    },
    [activeUser, biteTimerStart, coords]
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
    },
    []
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
    },
    [coords]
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
      return req;
    },
    [activeUser, coords, rescuers]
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

      const sb = getSupabase();
      if (sb) {
        sb.from('snake_sightings').insert({
          species_hint: s.speciesHint,
          district: s.district,
          location_label: s.locationLabel,
          latitude: s.latitude,
          longitude: s.longitude,
          habitat: s.habitat,
          notes: s.notes,
          sighted_at: s.sightedAt,
        }).then(() => setLastSyncedAt(new Date().toISOString()));
      }
      return s;
    },
    [activeUser, coords]
  );

  const loginUser = useCallback(
    (phone: string, pin: string) => {
      const cleaned = phone.replace(/\D/g, '');
      const matched = users.find(
        (u) => u.phone.replace(/\D/g, '') === cleaned && u.pin === pin.trim()
      );
      if (!matched) return false;
      const nowIso = new Date().toISOString();
      const updatedUser: UserAccount = { ...matched, lastLoginAt: nowIso };
      setActiveUser(updatedUser);
      setUsers((prev) => prev.map((u) => (u.id === matched.id ? updatedUser : u)));
      saveActiveUserId(matched.id);
      return true;
    },
    [users]
  );

  const registerUser = useCallback(
    (params: {
      fullName: string;
      phone: string;
      email?: string;
      district: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      pin: string;
    }): { ok: boolean; error?: 'invalid_phone' | 'pin_short' | 'phone_exists' } => {
      const cleaned = params.phone.replace(/\D/g, '');
      if (cleaned.length < 10) return { ok: false, error: 'invalid_phone' };
      if (params.pin.trim().length < 4) return { ok: false, error: 'pin_short' };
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
        pin: params.pin.trim(),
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
    },
    [activeUser]
  );

  const logoutUser = useCallback(() => {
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

  return (
    <StoreContext.Provider
      value={{
        isReady,
        isOfflineCached,
        supabaseEnabled: isSupabaseConfigured,
        lastSyncedAt,
        coords,
        isLocating,
        refreshLocation,
        biteTimerStart,
        elapsedSeconds,
        startBiteTimer,
        stopBiteTimer,
        emergencyModalOpen,
        openEmergencyModal: () => setEmergencyModalOpen(true),
        closeEmergencyModal: () => setEmergencyModalOpen(false),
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
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
};
