import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppStateSnapshot, BiteLog, Hospital } from '../types';

const SNAPSHOT_KEY = '@nagastra_state_v1';
const BITE_TIMER_KEY = '@nagastra_bite_timer_v1';
const BITE_LOG_KEY = '@nagastra_bite_log_v1';
const ACTIVE_USER_KEY = '@nagastra_active_user_id_v1';

export const OVERDUE_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 hours per flowchart

/**
 * Automatically evaluates hospitals against the 24-hour confirmation rule:
 * any hospital marked available/unavailable whose last confirmation is older than 24h
 * becomes `verification_overdue`.
 */
export const applyOverdueRule = (hospitals: Hospital[]): { updated: Hospital[]; newlyFlagged: number } => {
  const now = Date.now();
  let newlyFlagged = 0;

  const updated = hospitals.map((h) => {
    if (h.asvStatus === 'available' || h.asvStatus === 'unavailable') {
      const confirmedTime = h.lastConfirmedAt ? new Date(h.lastConfirmedAt).getTime() : 0;
      if (!confirmedTime || now - confirmedTime > OVERDUE_THRESHOLD_MS) {
        newlyFlagged += 1;
        return {
          ...h,
          asvStatus: 'verification_overdue' as const,
        };
      }
    }
    return h;
  });

  return { updated, newlyFlagged };
};

export const loadCachedSnapshot = async (): Promise<AppStateSnapshot | null> => {
  try {
    const raw = await AsyncStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AppStateSnapshot;
  } catch {
    return null;
  }
};

export const saveCachedSnapshot = async (snapshot: AppStateSnapshot): Promise<void> => {
  try {
    await AsyncStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // Gracefully ignore storage quota issues on constrained devices
  }
};

export const loadBiteTimerStart = async (): Promise<number | null> => {
  try {
    const raw = await AsyncStorage.getItem(BITE_TIMER_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
};

export const saveBiteTimerStart = async (timestampMs: number | null): Promise<void> => {
  try {
    if (timestampMs === null) {
      await AsyncStorage.removeItem(BITE_TIMER_KEY);
    } else {
      await AsyncStorage.setItem(BITE_TIMER_KEY, String(timestampMs));
    }
  } catch {
    // ignore
  }
};

export const loadActiveUserId = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(ACTIVE_USER_KEY);
  } catch {
    return null;
  }
};

export const saveActiveUserId = async (userId: string | null): Promise<void> => {
  try {
    if (userId === null) {
      await AsyncStorage.removeItem(ACTIVE_USER_KEY);
    } else {
      await AsyncStorage.setItem(ACTIVE_USER_KEY, userId);
    }
  } catch {
    // ignore
  }
};

export const loadBiteLog = async (): Promise<BiteLog | null> => {
  try {
    const raw = await AsyncStorage.getItem(BITE_LOG_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as BiteLog;
  } catch {
    return null;
  }
};

export const saveBiteLog = async (log: BiteLog): Promise<void> => {
  try {
    await AsyncStorage.setItem(BITE_LOG_KEY, JSON.stringify(log));
  } catch {
    // ignore
  }
};

export const formatRelativeTime = (
  iso: string | null,
  labels: { justNow: string; minutesAgo: string; hoursAgo: string; daysAgo: string; neverConfirmed: string }
): string => {
  if (!iso) return labels.neverConfirmed;
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return labels.justNow;
  if (mins < 60) return `${mins}${labels.minutesAgo}`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}${labels.hoursAgo}`;
  const days = Math.floor(hrs / 24);
  return `${days}${labels.daysAgo}`;
};
