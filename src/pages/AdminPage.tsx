import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  Key,
  Globe,
  Sliders,
  Activity,
  Terminal,
  LogOut,
  Lock,
  Eye,
  EyeOff,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Server,
  Zap,
  Trash2,
  Save,
  Wand2,
  LockKeyhole,
  Check,
  RotateCcw,
  Clock,
  Laptop,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext.tsx';
import { SiteSettings, AccessKeyConfig, ApiConfig, SecurityConfig, LogEntry, AdminStats, ThemePreset } from '../types/index.ts';

interface AdminPageProps {
  onExit: () => void;
}

type AdminTab = 'dashboard' | 'api' | 'access-key' | 'customization' | 'theme' | 'security' | 'logs';

const THEME_PRESETS: Record<
  ThemePreset,
  {
    name: string;
    primary: string;
    secondary: string;
    accent: string;
    bg: string;
  }
> = {
  matrix: {
    name: 'Matrix Green',
    primary: '#00ff66',
    secondary: '#00e5ff',
    accent: '#ff0055',
    bg: '#070b0e',
  },
  cyber: {
    name: 'Cyber Cyan',
    primary: '#00e5ff',
    secondary: '#38bdf8',
    accent: '#f43f5e',
    bg: '#050d14',
  },
  red: {
    name: 'Red Terminal',
    primary: '#ff3344',
    secondary: '#ff9900',
    accent: '#00e5ff',
    bg: '#0e0607',
  },
  purple: {
    name: 'Purple Cyber',
    primary: '#bf55ec',
    secondary: '#00e5ff',
    accent: '#ff007f',
    bg: '#0b0714',
  },
  custom: {
    name: 'Custom Palette',
    primary: '#00ff66',
    secondary: '#00e5ff',
    accent: '#ff0055',
    bg: '#070b0e',
  },
};

export const AdminPage: React.FC<AdminPageProps> = ({ onExit }) => {
  const { settings: currentThemeSettings, refreshSettings, updateLivePreview, resetLivePreview } = useTheme();

  // Auth State
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem('admin_token') || localStorage.getItem('admin_token'));
  const [usernameInput, setUsernameInput] = useState('admin');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  // Admin Data State
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(currentThemeSettings);
  const [accessKeyConfig, setAccessKeyConfig] = useState<AccessKeyConfig | null>(null);
  const [apiConfig, setApiConfig] = useState<ApiConfig | null>(null);
  const [securityConfig, setSecurityConfig] = useState<SecurityConfig | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logFilter, setLogFilter] = useState('ALL');

  // Form Controls
  const [newAccessKey, setNewAccessKey] = useState('');
  const [showCurrentKey, setShowCurrentKey] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isTestingApi, setIsTestingApi] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<{ success: boolean; message: string; latencyMs?: number } | null>(null);

  // Password Change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordChangeMsg, setPasswordChangeMsg] = useState<string | null>(null);
  const [passwordChangeError, setPasswordChangeError] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setSaveSuccessMsg(msg);
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  // Fetch all admin data
  const loadAdminData = useCallback(async () => {
    if (!token) return;

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [statsRes, settingsRes, logsRes] = await Promise.all([
        fetch('/api/admin/stats', { headers }),
        fetch('/api/admin/settings', { headers }),
        fetch('/api/admin/logs?limit=150', { headers }),
      ]);

      if (statsRes.status === 401 || settingsRes.status === 401) {
        // Session expired
        handleLogout();
        return;
      }

      if (statsRes.ok) {
        const data = await statsRes.json();
        setStats(data);
      }

      if (settingsRes.ok) {
        const data = await settingsRes.json();
        setSiteSettings(data.siteSettings);
        setAccessKeyConfig(data.accessKeyConfig);
        setApiConfig(data.apiConfig);
        setSecurityConfig(data.securityConfig);
      }

      if (logsRes.ok) {
        const data = await logsRes.json();
        setLogs(data.logs || []);
      }
    } catch (e) {
      console.error('Failed to load admin data:', e);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      loadAdminData();
    }
  }, [token, loadAdminData]);

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsLoggingIn(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameInput.trim(),
          password: passwordInput,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.message || 'Authentication failed.');
        return;
      }

      sessionStorage.setItem('admin_token', data.token);
      localStorage.setItem('admin_token', data.token);
      setToken(data.token);
      setPasswordInput('');
    } catch {
      setAuthError('Connection error to authentication daemon.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Handle Logout
  const handleLogout = async () => {
    if (token) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // ignore
      }
    }
    sessionStorage.removeItem('admin_token');
    localStorage.removeItem('admin_token');
    setToken(null);
    resetLivePreview();
  };

  // Update Website & Theme Settings
  const handleSaveSettings = async () => {
    if (!token) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          siteSettings,
          securityConfig,
        }),
      });

      if (res.ok) {
        showNotification('Settings and customization saved successfully!');
        await refreshSettings();
        loadAdminData();
      }
    } catch {
      alert('Error updating settings');
    } finally {
      setIsSaving(false);
    }
  };

  // Update or Rotate Access Key
  const handleUpdateAccessKey = async (keyToUse: string, isReq?: boolean) => {
    if (!token) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/access-key', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          accessKey: keyToUse,
          keyRequired: typeof isReq === 'boolean' ? isReq : accessKeyConfig?.keyRequired,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setAccessKeyConfig(data.accessKeyConfig);
        setNewAccessKey('');
        showNotification('Security Access Key updated & rotated!');
        loadAdminData();
      }
    } catch {
      alert('Failed to update access key');
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle Key Requirement
  const handleToggleKeyRequired = async (required: boolean) => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/access-key', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          keyRequired: required,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAccessKeyConfig(data.accessKeyConfig);
        showNotification(`Access key requirement ${required ? 'ENABLED' : 'DISABLED'}`);
        await refreshSettings();
      }
    } catch {
      alert('Failed to toggle requirement');
    }
  };

  // Generate Random Key
  const handleGenerateRandomKey = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/access-key/generate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.generatedKey) {
        setNewAccessKey(data.generatedKey);
      }
    } catch {
      // fallback
      const rand = `KEY-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      setNewAccessKey(rand);
    }
  };

  // Update API Config
  const handleSaveApiConfig = async () => {
    if (!token || !apiConfig) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/api-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(apiConfig),
      });
      if (res.ok) {
        showNotification('API Endpoint configuration saved!');
        loadAdminData();
      }
    } catch {
      alert('Failed to save API config');
    } finally {
      setIsSaving(false);
    }
  };

  // Test API Connection
  const handleTestApi = async () => {
    if (!token) return;
    setIsTestingApi(true);
    setApiTestResult(null);
    try {
      const res = await fetch('/api/admin/test-api', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          panApiEndpoint: apiConfig?.panApiEndpoint,
        }),
      });
      const data = await res.json();
      setApiTestResult({
        success: data.success,
        message: data.message,
        latencyMs: data.latencyMs,
      });
      loadAdminData();
    } catch {
      setApiTestResult({
        success: false,
        message: 'Diagnostics request failed: Gateway unreachable.',
      });
    } finally {
      setIsTestingApi(false);
    }
  };

  // Clear Logs
  const handleClearLogs = async () => {
    if (!token || !window.confirm('Clear all historical security audit logs?')) return;
    try {
      const res = await fetch('/api/admin/logs', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        showNotification('Audit logs cleared successfully');
        loadAdminData();
      }
    } catch {
      alert('Failed to clear logs');
    }
  };

  // Change Admin Password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPasswordChangeMsg(null);
    setPasswordChangeError(null);

    try {
      const res = await fetch('/api/admin/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordChangeError(data.message || 'Failed to change password.');
        return;
      }

      if (data.newToken) {
        sessionStorage.setItem('admin_token', data.newToken);
        localStorage.setItem('admin_token', data.newToken);
        setToken(data.newToken);
      }

      setPasswordChangeMsg('Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
    } catch {
      setPasswordChangeError('Error connecting to authentication service.');
    }
  };

  // Theme Preset Change
  const handleThemePresetSelect = (presetKey: ThemePreset) => {
    const preset = THEME_PRESETS[presetKey];
    if (!preset) return;

    const updated = {
      ...siteSettings,
      themePreset: presetKey,
      primaryColor: preset.primary,
      secondaryColor: preset.secondary,
      accentColor: preset.accent,
      backgroundColor: preset.bg,
    };
    setSiteSettings(updated);
    updateLivePreview(updated);
  };

  // ================= LOGIN SCREEN =================
  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 relative z-30">
        <div className="w-full max-w-md bg-[#080e14] border border-[var(--primary-color)]/40 rounded-lg p-8 shadow-2xl cyber-glow-primary font-mono space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded bg-[var(--primary-color)]/10 border border-[var(--primary-color)]/40 text-[var(--primary-color)] flex items-center justify-center mx-auto shadow-lg">
              <LockKeyhole className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-display font-bold text-white tracking-widest cyber-text-glow uppercase">
              SECURITY OPERATIONS TERMINAL
            </h1>
            <p className="text-xs text-slate-400">Restricted Administrator Gateway</p>
          </div>

          {/* Auth notice */}
          <div className="p-3 bg-slate-900/90 border border-slate-800 rounded text-[11px] text-slate-400 leading-relaxed">
            <span className="text-[var(--secondary-color)] font-bold">[DEFAULT ACCESS]:</span> Username: <code className="text-slate-200">admin</code> | Default Key: <code className="text-slate-200">adminawnish@2026</code>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Admin Username</label>
              <input
                id="admin-username"
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                required
                className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2.5 text-sm text-white focus:outline-none transition-colors font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Access Password</label>
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="text-[10px] text-slate-400 hover:text-[var(--primary-color)] flex items-center gap-1 cursor-pointer"
                >
                  {showLoginPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{showLoginPassword ? 'MASK' : 'REVEAL'}</span>
                </button>
              </div>
              <input
                id="admin-password"
                type={showLoginPassword ? 'text' : 'password'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                required
                placeholder="Enter password..."
                className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2.5 text-sm text-white focus:outline-none transition-colors font-mono"
              />
            </div>

            {authError && (
              <div className="p-3 rounded bg-red-950/60 border border-red-500/50 text-red-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{authError}</span>
              </div>
            )}

            <button
              id="admin-login-submit"
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 rounded bg-[var(--primary-color)] hover:bg-[#00e65c] text-black font-display font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2 cyber-glow-primary-hover transition-all cursor-pointer disabled:opacity-50"
            >
              {isLoggingIn ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>AUTHENTICATING...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>ENTER ADMIN TERMINAL</span>
                </>
              )}
            </button>
          </form>

          {/* Exit Link */}
          <div className="pt-2 text-center">
            <button
              onClick={onExit}
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors uppercase tracking-wider"
            >
              ← Return to Public Verification Terminal
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ================= ADMIN DASHBOARD =================
  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-200 font-mono flex flex-col relative z-30">
      {/* Top Admin Bar */}
      <header className="bg-[#0b141c] border-b border-[var(--primary-color)]/25 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-[var(--primary-color)]/10 border border-[var(--primary-color)]/40 text-[var(--primary-color)] flex items-center justify-center">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <h1 className="font-display font-bold text-white text-base tracking-wider flex items-center gap-2">
              <span>SECURITY OPERATIONS CENTER</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--primary-color)]/20 text-[var(--primary-color)] border border-[var(--primary-color)]/30 font-semibold">
                ROOT AUTH
              </span>
            </h1>
            <p className="text-[10px] text-slate-400">Endpoint: /adminawnishbhai</p>
          </div>
        </div>

        {/* Global Action items */}
        <div className="flex items-center gap-3">
          {saveSuccessMsg && (
            <div className="px-3 py-1 rounded bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-xs flex items-center gap-1.5 animate-fadeIn">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>{saveSuccessMsg}</span>
            </div>
          )}

          <button
            onClick={() => loadAdminData()}
            title="Refresh Metrics & Config"
            className="p-2 rounded border border-slate-700 hover:border-slate-500 text-slate-400 hover:text-white bg-slate-900/60 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={onExit}
            className="px-3 py-1.5 rounded border border-slate-700 hover:border-[var(--primary-color)] text-slate-300 hover:text-[var(--primary-color)] text-xs flex items-center gap-1.5 bg-slate-900/60 transition-colors"
          >
            <Laptop className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Public Terminal</span>
          </button>

          <button
            onClick={handleLogout}
            className="px-3 py-1.5 rounded border border-red-800 hover:bg-red-950/50 text-red-400 hover:text-red-300 text-xs flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Main Admin Grid */}
      <div className="flex-1 flex flex-col md:flex-row max-w-7xl w-full mx-auto p-4 sm:p-6 gap-6">
        {/* Navigation Sidebar */}
        <aside className="w-full md:w-64 shrink-0 space-y-1.5">
          <nav className="bg-[#091118] border border-slate-800 rounded-lg p-2 space-y-1">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-[var(--primary-color)]/15 text-[var(--primary-color)] border border-[var(--primary-color)]/30'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Dashboard & Overview</span>
            </button>

            <button
              onClick={() => setActiveTab('api')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === 'api'
                  ? 'bg-[var(--primary-color)]/15 text-[var(--primary-color)] border border-[var(--primary-color)]/30'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Server className="w-4 h-4" />
              <span>API Settings</span>
            </button>

            <button
              onClick={() => setActiveTab('access-key')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === 'access-key'
                  ? 'bg-[var(--primary-color)]/15 text-[var(--primary-color)] border border-[var(--primary-color)]/30'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Key className="w-4 h-4" />
              <span>Access Key Control</span>
            </button>

            <button
              onClick={() => setActiveTab('customization')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === 'customization'
                  ? 'bg-[var(--primary-color)]/15 text-[var(--primary-color)] border border-[var(--primary-color)]/30'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>Website Customization</span>
            </button>

            <button
              onClick={() => setActiveTab('theme')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === 'theme'
                  ? 'bg-[var(--primary-color)]/15 text-[var(--primary-color)] border border-[var(--primary-color)]/30'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Theme & Styling</span>
            </button>

            <button
              onClick={() => setActiveTab('security')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === 'security'
                  ? 'bg-[var(--primary-color)]/15 text-[var(--primary-color)] border border-[var(--primary-color)]/30'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Security & Rate Limits</span>
            </button>

            <button
              onClick={() => setActiveTab('logs')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === 'logs'
                  ? 'bg-[var(--primary-color)]/15 text-[var(--primary-color)] border border-[var(--primary-color)]/30'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Terminal className="w-4 h-4" />
              <span>Audit Logs</span>
              {logs.length > 0 && (
                <span className="ml-auto text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
                  {logs.length}
                </span>
              )}
            </button>
          </nav>

          {/* Quick System Badge */}
          <div className="p-3 bg-[#05090d] border border-slate-800/80 rounded text-[11px] space-y-1.5 text-slate-400">
            <div className="flex items-center justify-between text-slate-300">
              <span>SYSTEM DAEMON:</span>
              <span className="text-[var(--primary-color)] font-bold">ONLINE</span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span>API STATUS:</span>
              <span className="text-[var(--secondary-color)] uppercase font-semibold">
                {stats?.apiStatus || 'CONNECTED'}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span>KEY PROTECTION:</span>
              <span className={accessKeyConfig?.keyRequired ? 'text-emerald-400' : 'text-amber-400'}>
                {accessKeyConfig?.keyRequired ? 'ENABLED' : 'DISABLED'}
              </span>
            </div>
          </div>
        </aside>

        {/* Tab Content Panel */}
        <main className="flex-1 min-w-0 bg-[#091118] border border-slate-800 rounded-lg p-6 overflow-y-auto space-y-6">
          {/* ================= TAB 1: DASHBOARD ================= */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 animate-fadeIn">
              <div className="border-b border-slate-800 pb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-display font-bold text-white tracking-wider flex items-center gap-2">
                    <Activity className="w-5 h-5 text-[var(--primary-color)]" />
                    <span>SYSTEM DASHBOARD & METRICS</span>
                  </h2>
                  <p className="text-xs text-slate-400">Real-time operational telemetry & verification counters</p>
                </div>
                <button
                  onClick={handleTestApi}
                  disabled={isTestingApi}
                  className="px-3 py-1.5 rounded bg-[var(--primary-color)]/20 hover:bg-[var(--primary-color)]/30 border border-[var(--primary-color)]/40 text-[var(--primary-color)] text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{isTestingApi ? 'Testing Ping...' : 'Test API Health'}</span>
                </button>
              </div>

              {/* Metric Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Lookups */}
                <div className="p-4 rounded bg-[#04080c] border border-slate-800 space-y-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">TOTAL LOOKUPS</span>
                  <div className="text-2xl font-display font-bold text-white">
                    {stats?.stats.totalLookups ?? 0}
                  </div>
                  <div className="text-[10px] text-slate-500">Cumulative verified queries</div>
                </div>

                {/* Successful Lookups */}
                <div className="p-4 rounded bg-[#04080c] border border-emerald-900/40 space-y-1">
                  <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">SUCCESSFUL</span>
                  <div className="text-2xl font-display font-bold text-emerald-300">
                    {stats?.stats.successfulLookups ?? 0}
                  </div>
                  <div className="text-[10px] text-emerald-500/80">Valid payload responses</div>
                </div>

                {/* Failed Lookups */}
                <div className="p-4 rounded bg-[#04080c] border border-red-900/40 space-y-1">
                  <span className="text-[11px] font-bold text-red-400 uppercase tracking-wider">FAILED QUERIES</span>
                  <div className="text-2xl font-display font-bold text-red-300">
                    {stats?.stats.failedLookups ?? 0}
                  </div>
                  <div className="text-[10px] text-red-500/80">Invalid PAN / API failures</div>
                </div>

                {/* Invalid Key Attempts */}
                <div className="p-4 rounded bg-[#04080c] border border-amber-900/40 space-y-1">
                  <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">INVALID KEY HITS</span>
                  <div className="text-2xl font-display font-bold text-amber-300">
                    {stats?.stats.invalidKeyAttempts ?? 0}
                  </div>
                  <div className="text-[10px] text-amber-500/80">Unauthorized key attempts</div>
                </div>
              </div>

              {/* Status Overview Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded bg-[#04080c] border border-slate-800 space-y-3">
                  <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Server className="w-4 h-4 text-[var(--secondary-color)]" />
                    <span>EXTERNAL API GATEWAY STATUS</span>
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-400">Endpoint Protocol:</span>
                      <span className="text-slate-200">HTTPS / REST</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-400">Current Health:</span>
                      <span className="text-emerald-400 font-bold uppercase">{stats?.apiStatus || 'CONNECTED'}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-400">Last Verified:</span>
                      <span className="text-slate-300">
                        {stats?.apiLastTested ? new Date(stats.apiLastTested).toLocaleTimeString() : 'Recently'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded bg-[#04080c] border border-slate-800 space-y-3">
                  <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Key className="w-4 h-4 text-[var(--primary-color)]" />
                    <span>ACCESS KEY TELEMETRY</span>
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-400">Requirement Policy:</span>
                      <span className={accessKeyConfig?.keyRequired ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                        {accessKeyConfig?.keyRequired ? 'ENFORCED' : 'BYPASSED'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-400">Rotation Count:</span>
                      <span className="text-slate-200">{stats?.accessKeyConfig.historyCount ?? 0} historical keys</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-400">Last Key Update:</span>
                      <span className="text-slate-300">
                        {accessKeyConfig?.lastUpdated ? new Date(accessKeyConfig.lastUpdated).toLocaleDateString() : 'Active'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: API SETTINGS ================= */}
          {activeTab === 'api' && (
            <div className="space-y-6 animate-fadeIn">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-xl font-display font-bold text-white tracking-wider flex items-center gap-2">
                  <Server className="w-5 h-5 text-[var(--secondary-color)]" />
                  <span>EXTERNAL PAN API CONFIGURATION</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Configure upstream backend endpoint and safe diagnostic tests.
                </p>
              </div>

              {apiConfig && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                      PAN API Endpoint URL
                    </label>
                    <p className="text-[11px] text-slate-500 font-mono">
                      Use <code className="text-[var(--primary-color)]">{'{PAN_NUMBER}'}</code> as token placeholder for the target PAN.
                    </p>
                    <input
                      type="text"
                      value={apiConfig.panApiEndpoint}
                      onChange={(e) => setApiConfig({ ...apiConfig, panApiEndpoint: e.target.value })}
                      placeholder="https://pan-info-chi.vercel.app/pan-info?pan={PAN_NUMBER}"
                      className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--secondary-color)] rounded px-3.5 py-2.5 text-xs text-white focus:outline-none font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                      Timeout Threshold (milliseconds)
                    </label>
                    <input
                      type="number"
                      value={apiConfig.timeoutMs}
                      onChange={(e) => setApiConfig({ ...apiConfig, timeoutMs: parseInt(e.target.value) || 12000 })}
                      min={2000}
                      max={30000}
                      className="w-48 bg-[#04070a] border border-slate-700 focus:border-[var(--secondary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none font-mono"
                    />
                  </div>

                  {/* Test Connection Button & Output */}
                  <div className="p-4 rounded bg-[#04080c] border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                        CONNECTION DIAGNOSTICS
                      </span>
                      <button
                        type="button"
                        onClick={handleTestApi}
                        disabled={isTestingApi}
                        className="px-3.5 py-1.5 rounded bg-[var(--secondary-color)]/20 hover:bg-[var(--secondary-color)]/30 border border-[var(--secondary-color)]/40 text-[var(--secondary-color)] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>{isTestingApi ? 'Running Ping...' : 'Test API Connection'}</span>
                      </button>
                    </div>

                    {apiTestResult && (
                      <div
                        className={`p-3 rounded text-xs flex items-center justify-between ${
                          apiTestResult.success
                            ? 'bg-emerald-950/60 border border-emerald-500/50 text-emerald-300'
                            : 'bg-red-950/60 border border-red-500/50 text-red-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {apiTestResult.success ? (
                            <CheckCircle className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-red-400" />
                          )}
                          <span>{apiTestResult.message}</span>
                        </div>
                        {apiTestResult.latencyMs !== undefined && (
                          <span className="text-[11px] font-mono text-slate-400">
                            Latency: {apiTestResult.latencyMs}ms
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-3">
                    <button
                      type="button"
                      onClick={handleSaveApiConfig}
                      disabled={isSaving}
                      className="px-6 py-2.5 rounded bg-[var(--secondary-color)] hover:bg-[#38bdf8] text-black font-display font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isSaving ? 'Saving...' : 'Save API Settings'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 3: ACCESS KEY MANAGEMENT ================= */}
          {activeTab === 'access-key' && (
            <div className="space-y-6 animate-fadeIn">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-xl font-display font-bold text-white tracking-wider flex items-center gap-2">
                  <Key className="w-5 h-5 text-[var(--primary-color)]" />
                  <span>ACCESS KEY MANAGEMENT</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Manage authorized security keys required to perform PAN verification queries.
                </p>
              </div>

              {accessKeyConfig && (
                <div className="space-y-6">
                  {/* Current Key Card */}
                  <div className="p-4 rounded bg-[#04080c] border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        ACTIVE ACCESS KEY
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCurrentKey(!showCurrentKey)}
                          className="text-xs text-slate-400 hover:text-[var(--primary-color)] flex items-center gap-1 cursor-pointer"
                        >
                          {showCurrentKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{showCurrentKey ? 'Hide Key' : 'Show Key'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-3 bg-[#070e14] border border-slate-700 rounded flex items-center justify-between">
                      <code className="text-base text-[var(--primary-color)] font-bold tracking-widest">
                        {showCurrentKey ? accessKeyConfig.accessKey : '••••••••••••••••••••'}
                      </code>
                      <span className="text-[11px] text-slate-500">
                        Updated: {new Date(accessKeyConfig.lastUpdated).toLocaleDateString()}
                      </span>
                    </div>

                    {/* Key Requirement Switch */}
                    <div className="pt-2 flex items-center justify-between border-t border-slate-800/80">
                      <div>
                        <div className="text-xs font-semibold text-slate-300">Enforce Access Key Requirement</div>
                        <div className="text-[10px] text-slate-500">
                          If disabled, users can perform lookups without an access key.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleKeyRequired(!accessKeyConfig.keyRequired)}
                        className={`px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                          accessKeyConfig.keyRequired
                            ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-600/50'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {accessKeyConfig.keyRequired ? 'ENABLED' : 'DISABLED'}
                      </button>
                    </div>
                  </div>

                  {/* Update / Rotate Key Form */}
                  <div className="p-4 rounded bg-[#04080c] border border-slate-800 space-y-4">
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <RotateCcw className="w-4 h-4 text-[var(--primary-color)]" />
                      <span>ROTATE OR UPDATE ACCESS KEY</span>
                    </span>

                    <div className="space-y-2">
                      <label className="text-xs text-slate-400">Enter New Access Key</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newAccessKey}
                          onChange={(e) => setNewAccessKey(e.target.value)}
                          placeholder="e.g. CYBER-ACCESS-2026-X9"
                          className="flex-1 bg-[#070e14] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2.5 text-xs text-white focus:outline-none font-mono"
                        />
                        <button
                          type="button"
                          onClick={handleGenerateRandomKey}
                          className="px-3 py-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 text-xs flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Wand2 className="w-3.5 h-3.5 text-[var(--secondary-color)]" />
                          <span>Generate Key</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => handleUpdateAccessKey(newAccessKey)}
                        disabled={!newAccessKey.trim() || isSaving}
                        className="px-5 py-2.5 rounded bg-[var(--primary-color)] hover:bg-[#00e65c] text-black font-display font-bold text-xs uppercase tracking-wider flex items-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        <Check className="w-4 h-4" />
                        <span>UPDATE ACCESS KEY</span>
                      </button>
                    </div>
                  </div>

                  {/* Rotation History */}
                  {accessKeyConfig.keyRotationHistory?.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5" />
                        <span>RECENT KEY ROTATION ARCHIVE</span>
                      </span>
                      <div className="divide-y divide-slate-800 border border-slate-800 rounded bg-[#04080c] overflow-hidden text-xs">
                        {accessKeyConfig.keyRotationHistory.map((item, idx) => (
                          <div key={idx} className="p-2.5 flex items-center justify-between text-slate-400">
                            <code>{item.keyMasked}</code>
                            <span className="text-[10px] text-slate-500">
                              {new Date(item.rotatedAt).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 4: WEBSITE CUSTOMIZATION ================= */}
          {activeTab === 'customization' && (
            <div className="space-y-6 animate-fadeIn">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-xl font-display font-bold text-white tracking-wider flex items-center gap-2">
                  <Globe className="w-5 h-5 text-[var(--primary-color)]" />
                  <span>WEBSITE CUSTOMIZATION</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Update terminal branding, headings, button texts, status message, and notices.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Website Name</label>
                  <input
                    type="text"
                    value={siteSettings.siteName}
                    onChange={(e) => {
                      const updated = { ...siteSettings, siteName: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Logo Text</label>
                  <input
                    type="text"
                    value={siteSettings.logoText}
                    onChange={(e) => {
                      const updated = { ...siteSettings, logoText: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Main Heading</label>
                  <input
                    type="text"
                    value={siteSettings.mainHeading}
                    onChange={(e) => {
                      const updated = { ...siteSettings, mainHeading: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Subtitle / Tagline</label>
                  <input
                    type="text"
                    value={siteSettings.subHeading}
                    onChange={(e) => {
                      const updated = { ...siteSettings, subHeading: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Description</label>
                  <input
                    type="text"
                    value={siteSettings.description}
                    onChange={(e) => {
                      const updated = { ...siteSettings, description: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Lookup Button Text</label>
                  <input
                    type="text"
                    value={siteSettings.buttonText}
                    onChange={(e) => {
                      const updated = { ...siteSettings, buttonText: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Result Card Heading</label>
                  <input
                    type="text"
                    value={siteSettings.resultHeading}
                    onChange={(e) => {
                      const updated = { ...siteSettings, resultHeading: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">System Status Text</label>
                  <input
                    type="text"
                    value={siteSettings.systemStatusText}
                    onChange={(e) => {
                      const updated = { ...siteSettings, systemStatusText: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Announcement / Security Ticker</label>
                  <input
                    type="text"
                    value={siteSettings.announcementText}
                    onChange={(e) => {
                      const updated = { ...siteSettings, announcementText: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Privacy & Authorization Notice</label>
                  <textarea
                    rows={2}
                    value={siteSettings.privacyNotice}
                    onChange={(e) => {
                      const updated = { ...siteSettings, privacyNotice: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Footer Text</label>
                  <input
                    type="text"
                    value={siteSettings.footerText}
                    onChange={(e) => {
                      const updated = { ...siteSettings, footerText: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Contact / Support String</label>
                  <input
                    type="text"
                    value={siteSettings.contactText}
                    onChange={(e) => {
                      const updated = { ...siteSettings, contactText: e.target.value };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full bg-[#04070a] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3.5 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  disabled={isSaving}
                  className="px-6 py-2.5 rounded bg-[var(--primary-color)] hover:bg-[#00e65c] text-black font-display font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSaving ? 'Saving...' : 'SAVE WEBSITE CUSTOMIZATION'}</span>
                </button>
              </div>
            </div>
          )}

          {/* ================= TAB 5: THEME & STYLING ================= */}
          {activeTab === 'theme' && (
            <div className="space-y-6 animate-fadeIn">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-xl font-display font-bold text-white tracking-wider flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-[var(--primary-color)]" />
                  <span>CYBERPUNK THEME & VISUAL ARCHITECTURE</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Select predefined palettes or craft a custom cyberpunk color atmosphere.
                </p>
              </div>

              {/* Theme Presets */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">PRESET THEMES</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(Object.keys(THEME_PRESETS) as ThemePreset[]).filter(k => k !== 'custom').map((key) => {
                    const preset = THEME_PRESETS[key];
                    const isSelected = siteSettings.themePreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleThemePresetSelect(key)}
                        className={`p-3 rounded border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[var(--primary-color)] bg-[var(--primary-color)]/10 shadow-[0_0_10px_rgba(var(--primary-rgb),0.3)]'
                            : 'border-slate-800 hover:border-slate-600 bg-[#04080c]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-2">
                          <span className="w-3.5 h-3.5 rounded-full inline-block" style={{ backgroundColor: preset.primary }} />
                          <span className="w-3.5 h-3.5 rounded-full inline-block" style={{ backgroundColor: preset.secondary }} />
                          <span className="w-3.5 h-3.5 rounded-full inline-block" style={{ backgroundColor: preset.accent }} />
                        </div>
                        <div className="text-xs font-bold text-white">{preset.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Color Pickers */}
              <div className="p-4 rounded bg-[#04080c] border border-slate-800 space-y-4">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">FINE-GRAINED PALETTE</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Primary Color */}
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400">Primary Neon Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={siteSettings.primaryColor}
                        onChange={(e) => {
                          const updated = { ...siteSettings, primaryColor: e.target.value, themePreset: 'custom' as ThemePreset };
                          setSiteSettings(updated);
                          updateLivePreview(updated);
                        }}
                        className="w-9 h-9 rounded bg-transparent cursor-pointer border border-slate-700"
                      />
                      <input
                        type="text"
                        value={siteSettings.primaryColor}
                        onChange={(e) => {
                          const updated = { ...siteSettings, primaryColor: e.target.value, themePreset: 'custom' as ThemePreset };
                          setSiteSettings(updated);
                          updateLivePreview(updated);
                        }}
                        className="flex-1 bg-[#070e14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                  </div>

                  {/* Secondary Color */}
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400">Secondary Accent</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={siteSettings.secondaryColor}
                        onChange={(e) => {
                          const updated = { ...siteSettings, secondaryColor: e.target.value, themePreset: 'custom' as ThemePreset };
                          setSiteSettings(updated);
                          updateLivePreview(updated);
                        }}
                        className="w-9 h-9 rounded bg-transparent cursor-pointer border border-slate-700"
                      />
                      <input
                        type="text"
                        value={siteSettings.secondaryColor}
                        onChange={(e) => {
                          const updated = { ...siteSettings, secondaryColor: e.target.value, themePreset: 'custom' as ThemePreset };
                          setSiteSettings(updated);
                          updateLivePreview(updated);
                        }}
                        className="flex-1 bg-[#070e14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                  </div>

                  {/* Accent Color */}
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400">Warning / Alert Accent</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={siteSettings.accentColor}
                        onChange={(e) => {
                          const updated = { ...siteSettings, accentColor: e.target.value, themePreset: 'custom' as ThemePreset };
                          setSiteSettings(updated);
                          updateLivePreview(updated);
                        }}
                        className="w-9 h-9 rounded bg-transparent cursor-pointer border border-slate-700"
                      />
                      <input
                        type="text"
                        value={siteSettings.accentColor}
                        onChange={(e) => {
                          const updated = { ...siteSettings, accentColor: e.target.value, themePreset: 'custom' as ThemePreset };
                          setSiteSettings(updated);
                          updateLivePreview(updated);
                        }}
                        className="flex-1 bg-[#070e14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                  </div>

                  {/* Background Color */}
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400">Canvas Base Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={siteSettings.backgroundColor}
                        onChange={(e) => {
                          const updated = { ...siteSettings, backgroundColor: e.target.value, themePreset: 'custom' as ThemePreset };
                          setSiteSettings(updated);
                          updateLivePreview(updated);
                        }}
                        className="w-9 h-9 rounded bg-transparent cursor-pointer border border-slate-700"
                      />
                      <input
                        type="text"
                        value={siteSettings.backgroundColor}
                        onChange={(e) => {
                          const updated = { ...siteSettings, backgroundColor: e.target.value, themePreset: 'custom' as ThemePreset };
                          setSiteSettings(updated);
                          updateLivePreview(updated);
                        }}
                        className="flex-1 bg-[#070e14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* FX Controls: Glow & Animation */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Glow Intensity */}
                <div className="p-3.5 rounded bg-[#04080c] border border-slate-800 space-y-2">
                  <label className="text-xs font-bold text-slate-300 uppercase">Glow Intensity</label>
                  <div className="flex gap-2">
                    {(['high', 'medium', 'low'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          const updated = { ...siteSettings, glowIntensity: lvl };
                          setSiteSettings(updated);
                          updateLivePreview(updated);
                        }}
                        className={`flex-1 py-1.5 rounded text-xs uppercase font-semibold transition-colors cursor-pointer ${
                          siteSettings.glowIntensity === lvl
                            ? 'bg-[var(--primary-color)] text-black font-bold'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Animation Intensity */}
                <div className="p-3.5 rounded bg-[#04080c] border border-slate-800 space-y-2">
                  <label className="text-xs font-bold text-slate-300 uppercase">Matrix Rain Motion</label>
                  <div className="flex gap-2">
                    {(['normal', 'subtle', 'off'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          const updated = { ...siteSettings, animationIntensity: lvl };
                          setSiteSettings(updated);
                          updateLivePreview(updated);
                        }}
                        className={`flex-1 py-1.5 rounded text-xs uppercase font-semibold transition-colors cursor-pointer ${
                          siteSettings.animationIntensity === lvl
                            ? 'bg-[var(--primary-color)] text-black font-bold'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Border Radius */}
                <div className="p-3.5 rounded bg-[#04080c] border border-slate-800 space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-300 uppercase">
                    <span>Corner Radius</span>
                    <span>{siteSettings.borderRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={16}
                    value={siteSettings.borderRadius}
                    onChange={(e) => {
                      const updated = { ...siteSettings, borderRadius: parseInt(e.target.value) || 0 };
                      setSiteSettings(updated);
                      updateLivePreview(updated);
                    }}
                    className="w-full accent-[var(--primary-color)]"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  disabled={isSaving}
                  className="px-6 py-2.5 rounded bg-[var(--primary-color)] hover:bg-[#00e65c] text-black font-display font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>SAVE THEME SETTINGS</span>
                </button>
              </div>
            </div>
          )}

          {/* ================= TAB 6: SECURITY & RATE LIMITS ================= */}
          {activeTab === 'security' && (
            <div className="space-y-6 animate-fadeIn">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-xl font-display font-bold text-white tracking-wider flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[var(--accent-color)]" />
                  <span>SECURITY POLICIES & CREDENTIALS</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Manage rate-limiting thresholds, session durations, and administrator master password.
                </p>
              </div>

              {securityConfig && (
                <div className="space-y-6">
                  {/* Rate Limiting Parameters */}
                  <div className="p-4 rounded bg-[#04080c] border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                      <div>
                        <div className="text-xs font-bold text-slate-200 uppercase">Rate Limiting Protection</div>
                        <div className="text-[10px] text-slate-500">
                          Throttles repeated requests per IP to prevent spam or abuse.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSecurityConfig({
                            ...securityConfig,
                            rateLimitEnabled: !securityConfig.rateLimitEnabled,
                          })
                        }
                        className={`px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider cursor-pointer ${
                          securityConfig.rateLimitEnabled
                            ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-600/50'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {securityConfig.rateLimitEnabled ? 'ENABLED' : 'DISABLED'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-300 uppercase">
                          Max Lookups / Minute (per client)
                        </label>
                        <input
                          type="number"
                          value={securityConfig.maxLookupsPerMinute}
                          onChange={(e) =>
                            setSecurityConfig({
                              ...securityConfig,
                              maxLookupsPerMinute: parseInt(e.target.value) || 20,
                            })
                          }
                          min={5}
                          max={200}
                          className="w-full bg-[#070e14] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-300 uppercase">
                          Max Login Attempts / Minute
                        </label>
                        <input
                          type="number"
                          value={securityConfig.maxLoginAttemptsPerMinute}
                          onChange={(e) =>
                            setSecurityConfig({
                              ...securityConfig,
                              maxLoginAttemptsPerMinute: parseInt(e.target.value) || 5,
                            })
                          }
                          min={3}
                          max={30}
                          className="w-full bg-[#070e14] border border-slate-700 focus:border-[var(--primary-color)] rounded px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveSettings}
                      className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase transition-colors cursor-pointer"
                    >
                      Save Rate Limit Thresholds
                    </button>
                  </div>

                  {/* Change Admin Password */}
                  <form onSubmit={handleChangePassword} className="p-4 rounded bg-[#04080c] border border-slate-800 space-y-4">
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Lock className="w-4 h-4 text-amber-400" />
                      <span>CHANGE ROOT ADMIN PASSWORD</span>
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs text-slate-400">Current Password</label>
                        <input
                          type="password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          required
                          placeholder="Current admin password..."
                          className="w-full bg-[#070e14] border border-slate-700 focus:border-amber-400 rounded px-3 py-2 text-xs text-white font-mono"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-slate-400">New Password (min 6 chars)</label>
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          required
                          placeholder="New secure password..."
                          className="w-full bg-[#070e14] border border-slate-700 focus:border-amber-400 rounded px-3 py-2 text-xs text-white font-mono"
                        />
                      </div>
                    </div>

                    {passwordChangeMsg && (
                      <div className="p-3 rounded bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle className="w-4 h-4" />
                        <span>{passwordChangeMsg}</span>
                      </div>
                    )}

                    {passwordChangeError && (
                      <div className="p-3 rounded bg-red-950/60 border border-red-500/50 text-red-300 text-xs flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4" />
                        <span>{passwordChangeError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-black font-display font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      UPDATE ADMIN PASSWORD
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 7: AUDIT LOGS ================= */}
          {activeTab === 'logs' && (
            <div className="space-y-6 animate-fadeIn">
              <div className="border-b border-slate-800 pb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-display font-bold text-white tracking-wider flex items-center gap-2">
                    <Terminal className="w-5 h-5 text-[var(--primary-color)]" />
                    <span>SECURITY & TELEMETRY AUDIT TRAIL</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Safe metadata event log. Strictly sanitizes identifiers and prevents secret leakage.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={logFilter}
                    onChange={(e) => setLogFilter(e.target.value)}
                    className="bg-[#04080c] border border-slate-700 rounded px-3 py-1.5 text-xs text-slate-300 font-mono"
                  >
                    <option value="ALL">All Events</option>
                    <option value="SUCCESS">Success Only</option>
                    <option value="FAILED">Failures Only</option>
                    <option value="WARNING">Warnings</option>
                    <option value="PAN_LOOKUP">PAN Lookups</option>
                    <option value="ACCESS_KEY">Key Changes</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleClearLogs}
                    className="px-3 py-1.5 rounded bg-red-950/40 hover:bg-red-900/60 border border-red-800/50 text-red-300 text-xs flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Logs</span>
                  </button>
                </div>
              </div>

              {/* Logs Table */}
              <div className="border border-slate-800 rounded bg-[#04080c] overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#0b141c] border-b border-slate-800 text-[11px] text-slate-400 uppercase">
                    <tr>
                      <th className="p-3">TIMESTAMP</th>
                      <th className="p-3">EVENT TYPE</th>
                      <th className="p-3">STATUS</th>
                      <th className="p-3">CLIENT SNIPPET</th>
                      <th className="p-3">EVENT DETAILS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {logs
                      .filter((l) => {
                        if (logFilter === 'ALL') return true;
                        if (logFilter === 'SUCCESS' || logFilter === 'FAILED' || logFilter === 'WARNING') {
                          return l.status === logFilter;
                        }
                        return l.eventType.includes(logFilter);
                      })
                      .map((log) => {
                        return (
                          <tr key={log.id} className="hover:bg-slate-900/50 transition-colors">
                            <td className="p-3 text-slate-500 whitespace-nowrap">
                              {new Date(log.timestamp).toLocaleTimeString()}
                            </td>
                            <td className="p-3 font-semibold text-slate-200">{log.eventType}</td>
                            <td className="p-3 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  log.status === 'SUCCESS'
                                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/40'
                                    : log.status === 'FAILED'
                                    ? 'bg-red-950 text-red-400 border border-red-800/40'
                                    : log.status === 'WARNING'
                                    ? 'bg-amber-950 text-amber-400 border border-amber-800/40'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {log.status}
                              </span>
                            </td>
                            <td className="p-3 text-slate-400 whitespace-nowrap">{log.clientId}</td>
                            <td className="p-3 text-slate-300 max-w-md break-words">{log.details}</td>
                          </tr>
                        );
                      })}
                    {logs.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-slate-500 italic">
                          No audit log entries recorded.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
