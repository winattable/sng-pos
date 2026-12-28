import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';
export type TableDensity = 'comfortable' | 'compact';
export type LanguageCode =
  | 'en'
  | 'hi'
  | 'mr'
  | 'gu'
  | 'bn'
  | 'te'
  | 'ta'
  | 'kn'
  | 'pa'
  | 'ml'
  | 'or';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'default' | 'positive' | 'warning' | 'danger';
  undoLabel?: string;
  onUndo?: () => void | Promise<void>;
}

interface UiState {
  theme: ThemeMode;
  density: TableDensity;
  language: LanguageCode;
  activeUserId: string;
  commandPaletteOpen: boolean;
  amountsHidden: boolean;
  authEmail: string | null;
  toasts: ToastItem[];
  setTheme: (theme: ThemeMode) => void;
  setDensity: (density: TableDensity) => void;
  setLanguage: (lang: LanguageCode) => void;
  setActiveUserId: (id: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleAmountsHidden: () => void;
  loginWithEmail: (email: string) => void;
  logout: () => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const PREFS_KEY = 'sng_pos_ui_prefs_v11';
const AUTH_KEY = 'sng_pos_auth_email_v11';
const ACTIVE_USER_KEY = 'sng_pos_active_user_id_v11';

function loadAuthEmail(): string | null {
  try {
    return localStorage.getItem(AUTH_KEY);
  } catch {
    return null;
  }
}

function loadActiveUserId(): string {
  try {
    return localStorage.getItem(ACTIVE_USER_KEY) || 'user_owner';
  } catch {
    return 'user_owner';
  }
}

function loadPrefs(): { theme: ThemeMode; density: TableDensity; language: LanguageCode } {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        theme: p.theme === 'dark' || p.theme === 'system' ? p.theme : 'light',
        density: p.density === 'compact' ? 'compact' : 'comfortable',
        language: p.language || 'en',
      };
    }
  } catch {
    // ignore
  }
  return { theme: 'light', density: 'comfortable', language: 'en' };
}

function savePrefs(theme: ThemeMode, density: TableDensity, language: LanguageCode) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ theme, density, language }));
  } catch {
    // ignore
  }
}

export function applyThemeToDom(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
}

const initial = loadPrefs();
applyThemeToDom(initial.theme);

export const useUiStore = create<UiState>((set, get) => ({
  theme: initial.theme,
  density: initial.density,
  language: initial.language,
  activeUserId: loadActiveUserId(),
  commandPaletteOpen: false,
  amountsHidden: false,
  authEmail: loadAuthEmail(),
  toasts: [],

  setTheme: (theme) => {
    applyThemeToDom(theme);
    savePrefs(theme, get().density, get().language);
    set({ theme });
  },

  setDensity: (density) => {
    savePrefs(get().theme, density, get().language);
    set({ density });
  },

  setLanguage: (language) => {
    savePrefs(get().theme, get().density, language);
    set({ language });
  },

  setActiveUserId: (activeUserId) => {
    try {
      localStorage.setItem(ACTIVE_USER_KEY, activeUserId);
    } catch {
      // ignore
    }
    set({ activeUserId });
  },

  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),

  toggleAmountsHidden: () => set((s) => ({ amountsHidden: !s.amountsHidden })),

  loginWithEmail: (email) => {
    const normalized = email.trim().toLowerCase();
    try {
      localStorage.setItem(AUTH_KEY, normalized);
      localStorage.setItem(ACTIVE_USER_KEY, 'user_owner');
    } catch {
      // ignore
    }
    set({ authEmail: normalized, activeUserId: 'user_owner' });
  },

  logout: () => {
    try {
      localStorage.removeItem(AUTH_KEY);
      localStorage.removeItem(ACTIVE_USER_KEY);
    } catch {
      // ignore
    }
    set({ authEmail: null, activeUserId: 'user_owner' });
  },

  pushToast: (toast) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 4000);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
