import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { SiteSettings, PublicConfig } from '../types/index.ts';

interface ThemeContextType {
  settings: SiteSettings;
  keyRequired: boolean;
  systemStatus: string;
  isLoading: boolean;
  refreshSettings: () => Promise<void>;
  updateLivePreview: (newSettings: Partial<SiteSettings>) => void;
  resetLivePreview: () => void;
}

const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'PAN // VERIFY',
  logoText: 'PAN // VERIFY',
  mainHeading: 'PAN INFORMATION',
  subHeading: 'VERIFICATION TERMINAL',
  description: 'Enter PAN credentials to retrieve authorized information.',
  buttonText: 'VERIFY PAN',
  resultHeading: 'PAN VERIFICATION RESULT',
  systemStatusText: 'SYSTEM ONLINE',
  announcementText: 'SECURE VERIFICATION INTERFACE • AUTHENTICATED GATEWAY',
  footerText: 'PAN // VERIFY • Secure Verification Terminal',
  privacyNotice:
    'Use this service only for lawful and authorized verification. Do not submit PAN information belonging to another person without appropriate authorization.',
  contactText: 'Terminal Support: ops@pan-verify.internal',
  themePreset: 'matrix',
  primaryColor: '#00ff66',
  secondaryColor: '#00e5ff',
  accentColor: '#ff0055',
  backgroundColor: '#070b0e',
  cardOpacity: 85,
  glowIntensity: 'high',
  borderRadius: 8,
  animationIntensity: 'normal',
  showSensitiveByDefault: false,
};

function hexToRgb(hex: string): string {
  let clean = hex.replace('#', '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  const num = parseInt(clean, 16);
  if (isNaN(num)) return '0, 255, 102';
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `${r}, ${g}, ${b}`;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [keyRequired, setKeyRequired] = useState<boolean>(true);
  const [systemStatus, setSystemStatus] = useState<string>('ONLINE');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [originalSettings, setOriginalSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);

  const applyCssVariables = useCallback((s: SiteSettings) => {
    const root = document.documentElement;
    root.style.setProperty('--primary-color', s.primaryColor || '#00ff66');
    root.style.setProperty('--primary-rgb', hexToRgb(s.primaryColor || '#00ff66'));
    root.style.setProperty('--secondary-color', s.secondaryColor || '#00e5ff');
    root.style.setProperty('--secondary-rgb', hexToRgb(s.secondaryColor || '#00e5ff'));
    root.style.setProperty('--accent-color', s.accentColor || '#ff0055');
    root.style.setProperty('--accent-rgb', hexToRgb(s.accentColor || '#ff0055'));
    root.style.setProperty('--bg-color', s.backgroundColor || '#070b0e');
    root.style.setProperty('--border-radius', `${s.borderRadius || 8}px`);
    root.style.setProperty('--card-opacity', `${(s.cardOpacity || 85) / 100}`);

    const glowSpread = s.glowIntensity === 'high' ? '20px' : s.glowIntensity === 'low' ? '8px' : '14px';
    const glowOpacity = s.glowIntensity === 'high' ? '0.35' : s.glowIntensity === 'low' ? '0.15' : '0.25';
    root.style.setProperty('--glow-spread', glowSpread);
    root.style.setProperty('--glow-opacity', glowOpacity);
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/config/public');
      if (res.ok) {
        const data: PublicConfig = await res.json();
        setSettings(data.siteSettings);
        setOriginalSettings(data.siteSettings);
        setKeyRequired(data.keyRequired);
        setSystemStatus(data.systemStatus || 'ONLINE');
        applyCssVariables(data.siteSettings);
      }
    } catch (e) {
      console.warn('Failed to load public config, using defaults:', e);
      applyCssVariables(DEFAULT_SETTINGS);
    } finally {
      setIsLoading(false);
    }
  }, [applyCssVariables]);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const updateLivePreview = (newPartial: Partial<SiteSettings>) => {
    setSettings((prev) => {
      const merged = { ...prev, ...newPartial };
      applyCssVariables(merged);
      return merged;
    });
  };

  const resetLivePreview = () => {
    setSettings(originalSettings);
    applyCssVariables(originalSettings);
  };

  return (
    <ThemeContext.Provider
      value={{
        settings,
        keyRequired,
        systemStatus,
        isLoading,
        refreshSettings,
        updateLivePreview,
        resetLivePreview,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
