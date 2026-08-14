export type ThemePreset = 'matrix' | 'cyber' | 'red' | 'purple' | 'custom';

export interface SiteSettings {
  siteName: string;
  logoText: string;
  mainHeading: string;
  subHeading: string;
  description: string;
  buttonText: string;
  resultHeading: string;
  systemStatusText: string;
  announcementText: string;
  footerText: string;
  privacyNotice: string;
  contactText: string;
  themePreset: ThemePreset;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  cardOpacity: number;
  glowIntensity: 'high' | 'medium' | 'low';
  borderRadius: number;
  animationIntensity: 'normal' | 'subtle' | 'off';
  showSensitiveByDefault: boolean;
}

export interface AccessKeyConfig {
  accessKey: string;
  keyRequired: boolean;
  lastUpdated: string;
  keyRotationHistory: Array<{ keyMasked: string; rotatedAt: string }>;
}

export interface ApiConfig {
  panApiEndpoint: string;
  timeoutMs: number;
  lastTestedAt: string | null;
  lastTestStatus: 'connected' | 'failed' | 'untested';
  lastTestMessage: string | null;
}

export interface SecurityConfig {
  rateLimitEnabled: boolean;
  maxLookupsPerMinute: number;
  maxLoginAttemptsPerMinute: number;
  adminSessionDurationHours: number;
}

export interface PublicConfig {
  siteSettings: SiteSettings;
  keyRequired: boolean;
  systemStatus: string;
  serverTime: string;
}

export interface VerificationResponse {
  success: boolean;
  pan: string;
  timestamp: string;
  data: Record<string, unknown> | Array<unknown> | string | number | boolean | null;
  error?: string;
  message?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  eventType: string;
  status: 'SUCCESS' | 'FAILED' | 'WARNING' | 'INFO';
  clientId: string;
  details: string;
}

export interface AdminStats {
  stats: {
    totalLookups: number;
    successfulLookups: number;
    failedLookups: number;
    invalidKeyAttempts: number;
    lastLookupAt: string | null;
  };
  apiStatus: 'connected' | 'failed' | 'untested';
  apiLastTested: string | null;
  accessKeyConfig: {
    keyRequired: boolean;
    lastUpdated: string;
    historyCount: number;
  };
  systemStatus: string;
  activeSessions: number;
}
