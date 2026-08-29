import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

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
  themePreset: 'matrix' | 'cyber' | 'red' | 'purple' | 'custom';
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

export interface LogEntry {
  id: string;
  timestamp: string;
  eventType: string;
  status: 'SUCCESS' | 'FAILED' | 'WARNING' | 'INFO';
  clientId: string;
  details: string;
}

export interface DatabaseSchema {
  siteSettings: SiteSettings;
  accessKeyConfig: AccessKeyConfig;
  apiConfig: ApiConfig;
  securityConfig: SecurityConfig;
  adminAuth: {
    username: string;
    passwordHash: string;
    salt: string;
    sessions: Record<string, { username: string; createdAt: number; expiresAt: number }>;
  };
  stats: {
    totalLookups: number;
    successfulLookups: number;
    failedLookups: number;
    invalidKeyAttempts: number;
    lastLookupAt: string | null;
  };
  logs: LogEntry[];
}

const LOCAL_DATA_DIR = path.join(process.cwd(), 'data');
const LOCAL_DB_FILE = path.join(LOCAL_DATA_DIR, 'config.json');
const TMP_DATA_DIR = path.join('/tmp', 'pan_verify_data');
const TMP_DB_FILE = path.join(TMP_DATA_DIR, 'config.json');

// Password hash helper using PBKDF2
export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const generatedSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, generatedSalt, 10000, 64, 'sha512').toString('hex');
  return { hash, salt: generatedSalt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const verifyHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(verifyHash, 'hex'));
}

// Generate default salt & hash for initial admin password: adminawnish@2026
const initialAdmin = hashPassword('adminawnish@2026');

const DEFAULT_STATE: DatabaseSchema = {
  siteSettings: {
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
  },
  accessKeyConfig: {
    accessKey: 'CYBER-ACCESS-2026-X9',
    keyRequired: true,
    lastUpdated: new Date().toISOString(),
    keyRotationHistory: [],
  },
  apiConfig: {
    panApiEndpoint: 'https://pan-info-chi.vercel.app/pan-info?pan={PAN_NUMBER}',
    timeoutMs: 12000,
    lastTestedAt: null,
    lastTestStatus: 'untested',
    lastTestMessage: null,
  },
  securityConfig: {
    rateLimitEnabled: true,
    maxLookupsPerMinute: 20,
    maxLoginAttemptsPerMinute: 5,
    adminSessionDurationHours: 24,
  },
  adminAuth: {
    username: 'admin',
    passwordHash: initialAdmin.hash,
    salt: initialAdmin.salt,
    sessions: {},
  },
  stats: {
    totalLookups: 0,
    successfulLookups: 0,
    failedLookups: 0,
    invalidKeyAttempts: 0,
    lastLookupAt: null,
  },
  logs: [
    {
      id: crypto.randomBytes(6).toString('hex'),
      timestamp: new Date().toISOString(),
      eventType: 'SYSTEM_BOOT',
      status: 'INFO',
      clientId: 'SYSTEM',
      details: 'Secure PAN Verification Terminal daemon initialized.',
    },
  ],
};

class Database {
  private state: DatabaseSchema;

  constructor() {
    this.state = this.load();
  }

  private getDbFilePath(): string {
    if (process.env.VERCEL) {
      return TMP_DB_FILE;
    }
    return LOCAL_DB_FILE;
  }

  private load(): DatabaseSchema {
    try {
      // First check if tmp file exists (e.g. on warm Vercel lambda)
      let raw: string | null = null;
      if (fs.existsSync(TMP_DB_FILE)) {
        raw = fs.readFileSync(TMP_DB_FILE, 'utf-8');
      } else if (fs.existsSync(LOCAL_DB_FILE)) {
        raw = fs.readFileSync(LOCAL_DB_FILE, 'utf-8');
      }

      if (raw) {
        const parsed = JSON.parse(raw);
        // Merge with defaults in case of missing keys
        return {
          ...DEFAULT_STATE,
          ...parsed,
          siteSettings: { ...DEFAULT_STATE.siteSettings, ...(parsed.siteSettings || {}) },
          accessKeyConfig: { ...DEFAULT_STATE.accessKeyConfig, ...(parsed.accessKeyConfig || {}) },
          apiConfig: { ...DEFAULT_STATE.apiConfig, ...(parsed.apiConfig || {}) },
          securityConfig: { ...DEFAULT_STATE.securityConfig, ...(parsed.securityConfig || {}) },
          stats: { ...DEFAULT_STATE.stats, ...(parsed.stats || {}) },
          logs: Array.isArray(parsed.logs) ? parsed.logs : DEFAULT_STATE.logs,
          adminAuth: { ...DEFAULT_STATE.adminAuth, ...(parsed.adminAuth || {}) },
        };
      }
    } catch (e) {
      console.error('Failed to load database file, using default state:', e);
    }
    this.save(DEFAULT_STATE);
    return DEFAULT_STATE;
  }

  private save(state: DatabaseSchema): void {
    // Try primary path first
    const primaryDir = process.env.VERCEL ? TMP_DATA_DIR : LOCAL_DATA_DIR;
    const primaryFile = process.env.VERCEL ? TMP_DB_FILE : LOCAL_DB_FILE;

    try {
      if (!fs.existsSync(primaryDir)) {
        fs.mkdirSync(primaryDir, { recursive: true });
      }
      const tmpFile = `${primaryFile}.tmp.${Date.now()}`;
      fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf-8');
      fs.renameSync(tmpFile, primaryFile);
      return;
    } catch {
      // If primary failed (e.g. read-only fs on serverless), try /tmp fallback
      try {
        if (!fs.existsSync(TMP_DATA_DIR)) {
          fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
        }
        const tmpFile = `${TMP_DB_FILE}.tmp.${Date.now()}`;
        fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf-8');
        fs.renameSync(tmpFile, TMP_DB_FILE);
      } catch (fallbackError) {
        console.warn('Could not persist to disk, keeping state in memory:', fallbackError);
      }
    }
  }

  public getState(): DatabaseSchema {
    return this.state;
  }

  public updateSiteSettings(settings: Partial<SiteSettings>): SiteSettings {
    this.state.siteSettings = { ...this.state.siteSettings, ...settings };
    this.save(this.state);
    this.addLog('WEBSITE_SETTINGS_UPDATED', 'SUCCESS', 'ADMIN', 'Website customization updated');
    return this.state.siteSettings;
  }

  public updateAccessKey(newKey: string, keyRequired?: boolean): AccessKeyConfig {
    const oldKey = this.state.accessKeyConfig.accessKey;
    const maskedOld = oldKey.length > 4 ? `${oldKey.slice(0, 2)}***${oldKey.slice(-2)}` : '****';
    
    this.state.accessKeyConfig.keyRotationHistory.unshift({
      keyMasked: maskedOld,
      rotatedAt: new Date().toISOString(),
    });
    if (this.state.accessKeyConfig.keyRotationHistory.length > 20) {
      this.state.accessKeyConfig.keyRotationHistory.pop();
    }

    this.state.accessKeyConfig.accessKey = newKey.trim();
    if (typeof keyRequired === 'boolean') {
      this.state.accessKeyConfig.keyRequired = keyRequired;
    }
    this.state.accessKeyConfig.lastUpdated = new Date().toISOString();
    this.save(this.state);
    this.addLog('ACCESS_KEY_CHANGED', 'SUCCESS', 'ADMIN', 'Access key successfully rotated/updated');
    return this.state.accessKeyConfig;
  }

  public toggleKeyRequired(required: boolean): AccessKeyConfig {
    this.state.accessKeyConfig.keyRequired = required;
    this.state.accessKeyConfig.lastUpdated = new Date().toISOString();
    this.save(this.state);
    this.addLog(
      'ACCESS_KEY_REQUIREMENT_CHANGED',
      'INFO',
      'ADMIN',
      `Access key requirement set to ${required ? 'ENABLED' : 'DISABLED'}`
    );
    return this.state.accessKeyConfig;
  }

  public updateApiConfig(config: Partial<ApiConfig>): ApiConfig {
    this.state.apiConfig = { ...this.state.apiConfig, ...config };
    this.save(this.state);
    this.addLog('API_ENDPOINT_CHANGED', 'SUCCESS', 'ADMIN', 'API endpoint configuration updated');
    return this.state.apiConfig;
  }

  public updateSecurityConfig(config: Partial<SecurityConfig>): SecurityConfig {
    this.state.securityConfig = { ...this.state.securityConfig, ...config };
    this.save(this.state);
    this.addLog('SECURITY_SETTINGS_UPDATED', 'SUCCESS', 'ADMIN', 'Security & rate-limit parameters updated');
    return this.state.securityConfig;
  }

  public updateAdminPassword(newPassword: string): boolean {
    const { hash, salt } = hashPassword(newPassword);
    this.state.adminAuth.passwordHash = hash;
    this.state.adminAuth.salt = salt;
    // Invalidate old sessions
    this.state.adminAuth.sessions = {};
    this.save(this.state);
    this.addLog('ADMIN_PASSWORD_CHANGED', 'SUCCESS', 'ADMIN', 'Admin credentials updated. All sessions revoked.');
    return true;
  }

  public createSession(username: string): string {
    const token = crypto.randomBytes(32).toString('hex');
    const sessionDurationMs = (this.state.securityConfig.adminSessionDurationHours || 24) * 60 * 60 * 1000;
    const now = Date.now();
    
    this.state.adminAuth.sessions[token] = {
      username,
      createdAt: now,
      expiresAt: now + sessionDurationMs,
    };
    this.save(this.state);
    return token;
  }

  public validateSession(token: string): boolean {
    if (!token) return false;
    const session = this.state.adminAuth.sessions[token];
    if (!session) return false;
    if (Date.now() > session.expiresAt) {
      delete this.state.adminAuth.sessions[token];
      this.save(this.state);
      return false;
    }
    return true;
  }

  public removeSession(token: string): void {
    if (token && this.state.adminAuth.sessions[token]) {
      delete this.state.adminAuth.sessions[token];
      this.save(this.state);
    }
  }

  public recordLookup(success: boolean, isInvalidKey = false): void {
    this.state.stats.totalLookups += 1;
    this.state.stats.lastLookupAt = new Date().toISOString();
    if (success) {
      this.state.stats.successfulLookups += 1;
    } else {
      this.state.stats.failedLookups += 1;
    }
    if (isInvalidKey) {
      this.state.stats.invalidKeyAttempts += 1;
    }
    this.save(this.state);
  }

  public addLog(
    eventType: string,
    status: 'SUCCESS' | 'FAILED' | 'WARNING' | 'INFO',
    clientId: string,
    details: string
  ): void {
    const entry: LogEntry = {
      id: crypto.randomBytes(5).toString('hex'),
      timestamp: new Date().toISOString(),
      eventType,
      status,
      clientId: clientId.slice(0, 32),
      details,
    };
    this.state.logs.unshift(entry);
    // Keep max 250 logs
    if (this.state.logs.length > 250) {
      this.state.logs = this.state.logs.slice(0, 250);
    }
    this.save(this.state);
  }

  public clearLogs(): void {
    this.state.logs = [
      {
        id: crypto.randomBytes(5).toString('hex'),
        timestamp: new Date().toISOString(),
        eventType: 'LOGS_CLEARED',
        status: 'INFO',
        clientId: 'ADMIN',
        details: 'Audit logs cleared by administrator.',
      },
    ];
    this.save(this.state);
  }
}

export const db = new Database();
