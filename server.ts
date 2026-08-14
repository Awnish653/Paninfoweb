import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { db } from './server/db.ts';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '1mb' }));

// In-memory rate limiting tracker
interface RateLimitTracker {
  [ip: string]: {
    lookups: number[];
    logins: number[];
  };
}
const rateLimits: RateLimitTracker = {};

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || '127.0.0.1';
}

function maskIp(ip: string): string {
  if (ip.includes('.')) {
    const parts = ip.split('.');
    return `${parts[0]}.${parts[1]}.*.*`;
  }
  return ip.slice(0, 8) + '...';
}

function maskPan(pan: string): string {
  if (!pan || pan.length < 10) return '***';
  return `${pan.slice(0, 2)}***${pan.slice(-2)}`;
}

// Middleware: Admin Auth check
function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : (req.headers['x-admin-token'] as string);

  if (!token || !db.validateSession(token)) {
    res.status(401).json({ error: 'UNAUTHORIZED_ACCESS', message: 'Authentication required or session expired.' });
    return;
  }
  next();
}

// ================= PUBLIC API ROUTES =================

// Public configuration & theme endpoint
app.get('/api/config/public', (req: Request, res: Response) => {
  const state = db.getState();
  res.json({
    siteSettings: state.siteSettings,
    keyRequired: state.accessKeyConfig.keyRequired,
    systemStatus: 'ONLINE',
    serverTime: new Date().toISOString(),
  });
});

// PAN Verification Endpoint
app.post('/api/pan/verify', async (req: Request, res: Response): Promise<void> => {
  const clientIp = getClientIp(req);
  const maskedClient = maskIp(clientIp);
  const now = Date.now();
  const state = db.getState();

  // Rate Limiting Check
  if (state.securityConfig.rateLimitEnabled) {
    if (!rateLimits[clientIp]) {
      rateLimits[clientIp] = { lookups: [], logins: [] };
    }
    const oneMinAgo = now - 60000;
    rateLimits[clientIp].lookups = rateLimits[clientIp].lookups.filter((t) => t > oneMinAgo);

    if (rateLimits[clientIp].lookups.length >= state.securityConfig.maxLookupsPerMinute) {
      db.addLog(
        'RATE_LIMIT_EXCEEDED',
        'WARNING',
        maskedClient,
        `PAN lookup rate limit reached (${state.securityConfig.maxLookupsPerMinute}/min)`
      );
      res.status(429).json({
        error: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many verification requests. Please standby and try again shortly.',
      });
      return;
    }
    rateLimits[clientIp].lookups.push(now);
  }

  const { pan, accessKey } = req.body;

  // 1. Validate PAN format: 5 letters + 4 digits + 1 letter
  if (!pan || typeof pan !== 'string') {
    res.status(400).json({
      error: 'MISSING_PAN',
      message: 'PAN number is required.',
    });
    return;
  }

  const cleanPan = pan.trim().toUpperCase();
  const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

  if (!panRegex.test(cleanPan)) {
    db.addLog('INVALID_PAN_FORMAT', 'WARNING', maskedClient, `Format violation: [${cleanPan.slice(0, 3)}...]`);
    res.status(400).json({
      error: 'INVALID_PAN_FORMAT',
      message: 'Invalid PAN format. Standard format: 5 letters + 4 digits + 1 letter (e.g. ABCDE1234F).',
    });
    return;
  }

  // 2. Validate Access Key if enabled
  if (state.accessKeyConfig.keyRequired) {
    if (!accessKey || typeof accessKey !== 'string') {
      db.recordLookup(false, true);
      db.addLog('MISSING_ACCESS_KEY', 'WARNING', maskedClient, 'Attempt without required access key');
      res.status(401).json({
        error: 'ACCESS_KEY_REQUIRED',
        message: 'Security Access Key is required for this terminal.',
      });
      return;
    }

    const providedKey = accessKey.trim();
    const correctKey = state.accessKeyConfig.accessKey.trim();

    // Constant-time compare or direct check
    if (providedKey !== correctKey) {
      db.recordLookup(false, true);
      db.addLog('INVALID_ACCESS_KEY', 'FAILED', maskedClient, `Invalid key attempted for ${maskPan(cleanPan)}`);
      res.status(401).json({
        error: 'ACCESS_KEY_INVALID',
        message: 'Access Key invalid or expired. Contact system administrator for authorized credentials.',
      });
      return;
    }
  }

  // 3. Call External PAN API
  try {
    const rawEndpoint = state.apiConfig.panApiEndpoint || 'https://pan-info-chi.vercel.app/pan-info?pan={PAN_NUMBER}';
    let targetUrl: string;
    if (rawEndpoint.includes('{PAN_NUMBER}')) {
      targetUrl = rawEndpoint.replace('{PAN_NUMBER}', encodeURIComponent(cleanPan));
    } else if (rawEndpoint.includes('?')) {
      targetUrl = `${rawEndpoint}&pan=${encodeURIComponent(cleanPan)}`;
    } else {
      targetUrl = `${rawEndpoint}?pan=${encodeURIComponent(cleanPan)}`;
    }

    const timeoutMs = state.apiConfig.timeoutMs || 12000;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'PAN-Verify-Terminal/2.4 (Security-Audit)',
        Accept: 'application/json, text/plain, */*',
      },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      db.recordLookup(false);
      db.addLog(
        'PAN_LOOKUP_FAILED',
        'FAILED',
        maskedClient,
        `External API status ${response.status} for ${maskPan(cleanPan)}`
      );
      res.status(response.status >= 500 ? 502 : response.status).json({
        error: 'EXTERNAL_API_ERROR',
        message:
          response.status === 404
            ? 'NO INFORMATION FOUND FOR GIVEN PAN'
            : 'Verification server returned an error. Please verify PAN and retry.',
        statusCode: response.status,
      });
      return;
    }

    const contentType = response.headers.get('content-type') || '';
    let data: unknown;
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      try {
        data = JSON.parse(text);
      } catch {
        data = { rawResponse: text };
      }
    }

    db.recordLookup(true);
    db.addLog('PAN_LOOKUP_SUCCESS', 'SUCCESS', maskedClient, `Verified PAN ${maskPan(cleanPan)}`);

    res.json({
      success: true,
      pan: cleanPan,
      timestamp: new Date().toISOString(),
      data: data,
    });
  } catch (err: unknown) {
    const error = err as Error;
    db.recordLookup(false);
    if (error.name === 'AbortError') {
      db.addLog('PAN_LOOKUP_TIMEOUT', 'FAILED', maskedClient, `External API timeout for ${maskPan(cleanPan)}`);
      res.status(504).json({
        error: 'VERIFICATION_SERVER_TIMEOUT',
        message: 'Verification server request timed out. Please try again.',
      });
      return;
    }

    db.addLog('PAN_LOOKUP_FAILED', 'FAILED', maskedClient, `Network or gateway failure`);
    res.status(502).json({
      error: 'VERIFICATION_SERVER_UNAVAILABLE',
      message: 'Verification server currently unavailable or unreachable.',
    });
  }
});

// ================= ADMIN API ROUTES =================

// Admin Login
app.post('/api/admin/login', (req: Request, res: Response): void => {
  const clientIp = getClientIp(req);
  const maskedClient = maskIp(clientIp);
  const now = Date.now();
  const state = db.getState();

  // Rate Limiting check on login
  if (state.securityConfig.rateLimitEnabled) {
    if (!rateLimits[clientIp]) {
      rateLimits[clientIp] = { lookups: [], logins: [] };
    }
    const oneMinAgo = now - 60000;
    rateLimits[clientIp].logins = rateLimits[clientIp].logins.filter((t) => t > oneMinAgo);

    if (rateLimits[clientIp].logins.length >= state.securityConfig.maxLoginAttemptsPerMinute) {
      db.addLog(
        'ADMIN_LOGIN_RATE_LIMITED',
        'WARNING',
        maskedClient,
        `Admin login rate limit exceeded (${state.securityConfig.maxLoginAttemptsPerMinute}/min)`
      );
      res.status(429).json({
        error: 'TOO_MANY_ATTEMPTS',
        message: 'Too many login attempts. Locked for 60 seconds.',
      });
      return;
    }
    rateLimits[clientIp].logins.push(now);
  }

  const { username, password } = req.body;
  if (!username || !password) {
    res.status(400).json({ error: 'MISSING_CREDENTIALS', message: 'Username and password required.' });
    return;
  }

  const adminAuth = state.adminAuth;
  const usernameMatch = username === adminAuth.username;
  
  let passwordMatch = false;
  try {
    const verifyHash = crypto.pbkdf2Sync(password, adminAuth.salt, 10000, 64, 'sha512').toString('hex');
    passwordMatch = crypto.timingSafeEqual(Buffer.from(adminAuth.passwordHash, 'hex'), Buffer.from(verifyHash, 'hex'));
  } catch {
    passwordMatch = false;
  }

  if (!usernameMatch || !passwordMatch) {
    db.addLog('ADMIN_LOGIN_FAILED', 'FAILED', maskedClient, `Invalid credentials for user: ${username}`);
    res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid admin username or password.' });
    return;
  }

  const token = db.createSession(username);
  db.addLog('ADMIN_LOGIN_SUCCESS', 'SUCCESS', maskedClient, `Admin authenticated: ${username}`);

  res.json({
    success: true,
    token,
    username,
    expiresInHours: state.securityConfig.adminSessionDurationHours || 24,
  });
});

// Admin Logout
app.post('/api/admin/logout', requireAdminAuth, (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : (req.headers['x-admin-token'] as string);
  if (token) {
    db.removeSession(token);
  }
  res.json({ success: true, message: 'Logged out successfully.' });
});

// Admin Auth Status check
app.get('/api/admin/me', requireAdminAuth, (req: Request, res: Response) => {
  res.json({
    authenticated: true,
    user: db.getState().adminAuth.username,
  });
});

// Admin Metrics & Stats
app.get('/api/admin/stats', requireAdminAuth, (req: Request, res: Response) => {
  const state = db.getState();
  res.json({
    stats: state.stats,
    apiStatus: state.apiConfig.lastTestStatus,
    apiLastTested: state.apiConfig.lastTestedAt,
    accessKeyConfig: {
      keyRequired: state.accessKeyConfig.keyRequired,
      lastUpdated: state.accessKeyConfig.lastUpdated,
      historyCount: state.accessKeyConfig.keyRotationHistory.length,
    },
    systemStatus: 'ONLINE',
    activeSessions: Object.keys(state.adminAuth.sessions).length,
  });
});

// Get Full Admin Settings
app.get('/api/admin/settings', requireAdminAuth, (req: Request, res: Response) => {
  const state = db.getState();
  res.json({
    siteSettings: state.siteSettings,
    accessKeyConfig: state.accessKeyConfig,
    apiConfig: state.apiConfig,
    securityConfig: state.securityConfig,
  });
});

// Update Site / Theme Settings
app.put('/api/admin/settings', requireAdminAuth, (req: Request, res: Response) => {
  const { siteSettings, securityConfig } = req.body;
  let updatedSettings = db.getState().siteSettings;
  let updatedSecurity = db.getState().securityConfig;

  if (siteSettings && typeof siteSettings === 'object') {
    updatedSettings = db.updateSiteSettings(siteSettings);
  }
  if (securityConfig && typeof securityConfig === 'object') {
    updatedSecurity = db.updateSecurityConfig(securityConfig);
  }

  res.json({
    success: true,
    siteSettings: updatedSettings,
    securityConfig: updatedSecurity,
  });
});

// Update or Rotate Access Key
app.put('/api/admin/access-key', requireAdminAuth, (req: Request, res: Response) => {
  const { accessKey, keyRequired } = req.body;

  if (typeof accessKey === 'string' && accessKey.trim().length > 0) {
    const updated = db.updateAccessKey(accessKey, typeof keyRequired === 'boolean' ? keyRequired : undefined);
    res.json({ success: true, accessKeyConfig: updated });
    return;
  }

  if (typeof keyRequired === 'boolean') {
    const updated = db.toggleKeyRequired(keyRequired);
    res.json({ success: true, accessKeyConfig: updated });
    return;
  }

  res.status(400).json({ error: 'INVALID_INPUT', message: 'Access key string or keyRequired boolean is required.' });
});

// Generate Random Access Key
app.post('/api/admin/access-key/generate', requireAdminAuth, (req: Request, res: Response) => {
  const part1 = crypto.randomBytes(2).toString('hex').toUpperCase();
  const part2 = crypto.randomBytes(3).toString('hex').toUpperCase();
  const part3 = crypto.randomBytes(2).toString('hex').toUpperCase();
  const newKey = `KEY-${part1}-${part2}-${part3}`;

  res.json({
    success: true,
    generatedKey: newKey,
  });
});

// Update API endpoint config
app.put('/api/admin/api-config', requireAdminAuth, (req: Request, res: Response) => {
  const { panApiEndpoint, timeoutMs } = req.body;
  if (!panApiEndpoint || typeof panApiEndpoint !== 'string') {
    res.status(400).json({ error: 'INVALID_ENDPOINT', message: 'API Endpoint URL is required.' });
    return;
  }

  const updated = db.updateApiConfig({
    panApiEndpoint: panApiEndpoint.trim(),
    timeoutMs: typeof timeoutMs === 'number' && timeoutMs > 1000 ? timeoutMs : 12000,
  });

  res.json({ success: true, apiConfig: updated });
});

// Test External API Connection safely
app.post('/api/admin/test-api', requireAdminAuth, async (req: Request, res: Response) => {
  const state = db.getState();
  const testEndpoint = req.body.panApiEndpoint || state.apiConfig.panApiEndpoint;

  const samplePan = 'ABCDE1234F';
  let targetUrl: string;
  if (testEndpoint.includes('{PAN_NUMBER}')) {
    targetUrl = testEndpoint.replace('{PAN_NUMBER}', samplePan);
  } else if (testEndpoint.includes('?')) {
    targetUrl = `${testEndpoint}&pan=${samplePan}`;
  } else {
    targetUrl = `${testEndpoint}?pan=${samplePan}`;
  }

  const startTime = Date.now();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'PAN-Verify-Terminal-Diagnostics/1.0',
        Accept: 'application/json, text/plain, */*',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const latency = Date.now() - startTime;
    const isSuccess = response.ok || response.status === 404; // 404 from pan api still means connected and reachable

    db.updateApiConfig({
      lastTestedAt: new Date().toISOString(),
      lastTestStatus: isSuccess ? 'connected' : 'failed',
      lastTestMessage: `HTTP ${response.status} (${latency}ms)`,
    });

    res.json({
      success: isSuccess,
      status: response.status,
      latencyMs: latency,
      message: `Connection test completed: HTTP ${response.status} in ${latency}ms.`,
    });
  } catch (err: unknown) {
    const error = err as Error;
    const latency = Date.now() - startTime;
    db.updateApiConfig({
      lastTestedAt: new Date().toISOString(),
      lastTestStatus: 'failed',
      lastTestMessage: error.name === 'AbortError' ? 'Connection timed out (>8000ms)' : 'Host unreachable',
    });

    res.status(502).json({
      success: false,
      latencyMs: latency,
      message: error.name === 'AbortError' ? 'Connection timed out (>8000ms)' : 'Unable to connect to target endpoint.',
    });
  }
});

// Activity & Security Logs
app.get('/api/admin/logs', requireAdminAuth, (req: Request, res: Response) => {
  const state = db.getState();
  const limit = parseInt(req.query.limit as string) || 100;
  const filter = (req.query.filter as string)?.toUpperCase();

  let logs = state.logs;
  if (filter && filter !== 'ALL') {
    logs = logs.filter((l) => l.eventType.includes(filter) || l.status === filter);
  }

  res.json({
    total: logs.length,
    logs: logs.slice(0, limit),
  });
});

// Clear Logs
app.delete('/api/admin/logs', requireAdminAuth, (req: Request, res: Response) => {
  db.clearLogs();
  res.json({ success: true, message: 'Audit logs cleared.' });
});

// Change Admin Password
app.put('/api/admin/password', requireAdminAuth, (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    res.status(400).json({ error: 'INVALID_PASSWORD', message: 'New password must be at least 6 characters.' });
    return;
  }

  const adminAuth = db.getState().adminAuth;
  let currentValid = false;
  try {
    const verifyHash = crypto.pbkdf2Sync(currentPassword, adminAuth.salt, 10000, 64, 'sha512').toString('hex');
    currentValid = crypto.timingSafeEqual(Buffer.from(adminAuth.passwordHash, 'hex'), Buffer.from(verifyHash, 'hex'));
  } catch {
    currentValid = false;
  }

  if (!currentValid) {
    res.status(401).json({ error: 'INVALID_CURRENT_PASSWORD', message: 'Current password verification failed.' });
    return;
  }

  db.updateAdminPassword(newPassword);
  // Create a new session for the current admin so they don't get kicked out immediately
  const newToken = db.createSession(adminAuth.username);

  res.json({
    success: true,
    message: 'Admin credentials updated successfully.',
    newToken,
  });
});

// ================= VITE MIDDLEWARE & STATIC SERVE =================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[PAN // VERIFY] Server operational on port ${PORT}`);
  });
}

startServer();
