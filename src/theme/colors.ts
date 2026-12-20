import { AsvStatus } from '../types';

export const colors = {
  // Core brand & medical authority
  navy: '#0F2744',
  navyLight: '#1B3B63',
  navySoft: '#E8EEF5',

  // Emergency / Danger
  crimson: '#DC2626',
  crimsonDark: '#B91C1C',
  crimsonSoft: '#FEE2E2',
  crimsonBorder: '#FCA5A5',

  // First aid & Rescue trust accent
  teal: '#0D9488',
  tealDark: '#0F766E',
  tealSoft: '#CCFBF1',

  // Status tokens
  emerald: '#059669',
  emeraldSoft: '#D1FAE5',
  amber: '#D97706',
  amberSoft: '#FEF3C7',
  slate: '#64748B',
  slateSoft: '#E2E8F0',
  indigo: '#4338CA',
  indigoSoft: '#E0E7FF',
  purple: '#7E22CE',
  purpleSoft: '#F3E8FF',

  // Neutrals
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  white: '#FFFFFF',
};

export const asvStatusStyle: Record<
  AsvStatus,
  { bg: string; fg: string; border: string; icon: 'checkmark-circle' | 'close-circle' | 'time' | 'help-circle' }
> = {
  available: {
    bg: colors.emeraldSoft,
    fg: '#065F46',
    border: '#6EE7B7',
    icon: 'checkmark-circle',
  },
  unavailable: {
    bg: colors.crimsonSoft,
    fg: '#991B1B',
    border: '#FCA5A5',
    icon: 'close-circle',
  },
  verification_overdue: {
    bg: colors.amberSoft,
    fg: '#92400E',
    border: '#FCD34D',
    icon: 'time',
  },
  not_reported: {
    bg: colors.slateSoft,
    fg: '#334155',
    border: '#CBD5E1',
    icon: 'help-circle',
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
};

export const shadow = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 6,
  },
};
