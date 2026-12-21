export type Language = 'en' | 'mr' | 'hi';

export type BiteSite = 'foot_ankle' | 'lower_leg' | 'hand_finger' | 'arm' | 'other';

export interface BiteLog {
  biteSite: BiteSite | null;
  symptoms: { id: string; notedAt: string }[];
  notes: string;
}

export type AsvStatus =
  | 'available'
  | 'unavailable'
  | 'verification_overdue'
  | 'not_reported';

export type VerificationSource =
  | 'hospital_self_update'
  | 'admin_verified'
  | 'dho_nhm_list'
  | 'state_drug_store';

export type UpdateModel = 'self_update' | 'admin_verified';

export type FacilityType =
  | 'civil_hospital'
  | 'district_hospital'
  | 'sub_district_hospital'
  | 'phc'
  | 'rural_hospital'
  | 'private_hospital'
  | 'medical_college'
  | 'clinic';

export type RescueStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'en_route'
  | 'completed'
  | 'cancelled';

export type LocalizedText = {
  en: string;
  mr: string;
  hi: string;
};

export type RouteName =
  | 'home'
  | 'hospitals'
  | 'hospital_detail'
  | 'first_aid'
  | 'snakes'
  | 'snake_identify'
  | 'rescue'
  | 'sighting'
  | 'user_auth'
  | 'staff_portal'
  | 'admin_portal';

export interface UserAccount {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  district: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  pin: string; // Demo local storage only; replace with Supabase Auth in production
  createdAt: string;
  lastLoginAt: string;
}

export interface AsvCategory {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  coversSpeciesIds: string[];
}

export interface HospitalAsvEntry {
  categoryId: string;
  status: AsvStatus;
  vialsCount: number | null;
  confirmedAt: string | null;
  updatedById: string;
  verificationSource: VerificationSource;
}

export interface Hospital {
  id: string;
  name: string;
  district: string;
  taluka: string;
  address: string;
  facilityType: FacilityType;
  phone: string;
  emergencyPhone?: string;
  latitude: number;
  longitude: number;
  treatsSnakebite: boolean;
  isVerified: boolean;
  onGovernmentList: boolean;
  hasIcuVentilator: boolean;
  asvStatus: AsvStatus;
  vialsInStock: number | null;
  lastConfirmedAt: string | null;
  lastConfirmedBy: string;
  verificationSource: VerificationSource;
  updateModel: UpdateModel;
  categoryStock: HospitalAsvEntry[];
  notes: string;
}

export interface HospitalStaff {
  id: string;
  staffCode: string;
  fullName: string;
  role: string;
  phone: string;
  hospitalId: string;
  pin: string; // Demo only; use Supabase Auth / hashed PIN in production
  dailyReminderEnabled: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
}

export interface AsvUpdateLog {
  id: string;
  hospitalId: string;
  hospitalName: string;
  categoryId: string | null;
  previousStatus: AsvStatus | null;
  newStatus: AsvStatus;
  vialsCount: number | null;
  updatedById: string;
  updatedByName: string;
  verificationSource: VerificationSource;
  notes: string;
  createdAt: string;
}

export interface SnakeSpecies {
  id: string;
  commonName: LocalizedText;
  scientificName: string;
  localNote: LocalizedText;
  category: 'venomous' | 'non_venomous';
  venomType?: LocalizedText;
  riskBadge: LocalizedText;
  lengthRange: string;
  activityTime: LocalizedText;
  habitats: LocalizedText;
  keyFeatures: LocalizedText[];
  lookAlikeNote: LocalizedText;
  asvCategoryIds: string[];
  imageKey:
    | 'spectacled_cobra'
    | 'russells_viper'
    | 'common_krait'
    | 'saw_scaled_viper'
    | 'indian_rat_snake'
    | 'checkered_keelback';
  districts: string[];
}

export interface DistrictSeasonalTip {
  district: string;
  peakSeason: LocalizedText;
  highRiskHabitats: LocalizedText;
  preventionTips: LocalizedText[];
  commonSpecies: LocalizedText;
}

export interface Rescuer {
  id: string;
  fullName: string;
  phone: string;
  district: string;
  taluka: string;
  latitude: number;
  longitude: number;
  certificationId: string;
  isVerified: boolean;
  isAvailable: boolean;
  completedRescues: number;
}

export interface RescueRequest {
  id: string;
  userId?: string | null;
  callerName: string;
  callerPhone: string;
  district: string;
  locationLabel: string;
  latitude: number;
  longitude: number;
  description: string;
  assignedRescuerId: string | null;
  attemptedRescuerIds: string[];
  status: RescueStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SnakeSighting {
  id: string;
  userId?: string | null;
  speciesHint: string;
  district: string;
  locationLabel: string;
  latitude: number | null;
  longitude: number | null;
  habitat: string;
  notes: string;
  photoUri: string | null;
  sightedAt: string;
  reportedAt: string;
}

export interface EmergencyReport {
  id: string;
  userId?: string | null;
  district: string;
  latitude: number | null;
  longitude: number | null;
  biteTimestamp: string;
  called112: boolean;
  selectedHospitalId: string | null;
  notes: string;
  resolved: boolean;
  createdAt: string;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
  source: 'gps' | 'default_pune';
}

export interface AppStateSnapshot {
  hospitals: Hospital[];
  asvCategories: AsvCategory[];
  hospitalStaff: HospitalStaff[];
  updateHistory: AsvUpdateLog[];
  rescuers: Rescuer[];
  rescueRequests: RescueRequest[];
  sightings: SnakeSighting[];
  emergencyReports: EmergencyReport[];
  users?: UserAccount[];
  lastSyncedAt: string;
}
