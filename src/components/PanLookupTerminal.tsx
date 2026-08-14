import React, { useState, useEffect } from 'react';
import { Terminal, Key, ShieldCheck, AlertCircle, ArrowRight, Eye, EyeOff, CheckCircle2, RotateCw } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.tsx';
import { VerificationResponse } from '../types/index.ts';

interface PanLookupTerminalProps {
  onVerificationSuccess: (result: VerificationResponse) => void;
  onClear: () => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
}

const LOADING_STEPS = [
  'INITIALIZING ENCRYPTED HANDSHAKE...',
  'AUTHENTICATING ACCESS KEY WITH SECURITY DAEMON...',
  'DISPATCHING SECURE PAN QUERY TO VERIFICATION ENGINE...',
  'DECRYPTING AND NORMALIZING DATA PAYLOAD...',
];

export const PanLookupTerminal: React.FC<PanLookupTerminalProps> = ({
  onVerificationSuccess,
  onClear,
  isLoading,
  setIsLoading,
}) => {
  const { settings, keyRequired } = useTheme();
  const [pan, setPan] = useState('');
  const [accessKey, setAccessKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Auto-uppercase & filter non-alphanumeric
  const handlePanChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    setPan(raw);
    if (errorMessage) setErrorMessage(null);
  };

  // PAN format validator: 5 letters + 4 numbers + 1 letter
  const isValidPanFormat = (val: string): boolean => {
    return /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(val);
  };

  // Step ticker during loading
  useEffect(() => {
    if (!isLoading) {
      setCurrentStepIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setCurrentStepIndex((prev) => (prev < LOADING_STEPS.length - 1 ? prev + 1 : prev));
    }, 450);
    return () => clearInterval(interval);
  }, [isLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanPan = pan.trim().toUpperCase();

    if (!cleanPan) {
      setErrorMessage('PAN number is required to initiate verification query.');
      return;
    }

    if (!isValidPanFormat(cleanPan)) {
      setErrorMessage('INVALID PAN FORMAT: Must be exactly 5 letters, 4 numbers, and 1 letter (e.g. ABCDE1234F).');
      return;
    }

    if (keyRequired && !accessKey.trim()) {
      setErrorMessage('SECURITY ACCESS KEY REQUIRED: Please enter authorized terminal key.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/pan/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pan: cleanPan,
          accessKey: accessKey.trim(),
        }),
      });

      const json = await response.json();

      if (!response.ok) {
        setErrorMessage(json.message || 'Verification request failed. Check PAN format or authorization key.');
        return;
      }

      onVerificationSuccess(json);
    } catch (err: unknown) {
      console.error('PAN verification error:', err);
      setErrorMessage('VERIFICATION SERVER UNAVAILABLE: Unable to connect to verification backend.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setPan('');
    setAccessKey('');
    setErrorMessage(null);
    onClear();
  };

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Terminal Card Window */}
      <div
        className="rounded-lg border border-[var(--primary-color)]/30 bg-[#070e14]/90 backdrop-blur-md shadow-2xl overflow-hidden cyber-glow-primary transition-all duration-300"
        style={{
          borderRadius: `${settings.borderRadius || 8}px`,
        }}
      >
        {/* Terminal Header Bar */}
        <div className="bg-[#0b161e] border-b border-[var(--primary-color)]/20 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-500/80 inline-block" />
            <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
            <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block" />
            <span className="text-xs text-slate-400 font-mono ml-2 tracking-wider flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-[var(--primary-color)]" />
              <span>TERMINAL // PAN-VERIFY-NODE</span>
            </span>
          </div>

          <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2">
            <span className="hidden sm:inline text-slate-500">MODE:</span>
            <span className="text-[var(--secondary-color)] uppercase font-semibold">QUERY_ACTIVE</span>
          </div>
        </div>

        {/* Terminal Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Hero Section */}
          <div className="text-center sm:text-left space-y-2 border-b border-slate-800/80 pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-wide flex items-center gap-2.5">
                <ShieldCheck className="w-7 h-7 text-[var(--primary-color)] inline" />
                <span className="cyber-text-glow">{settings.mainHeading || 'PAN INFORMATION'}</span>
              </h1>
              <span className="text-xs font-mono px-2.5 py-1 rounded bg-[var(--primary-color)]/10 text-[var(--primary-color)] border border-[var(--primary-color)]/30 font-semibold tracking-wider">
                {settings.subHeading || 'VERIFICATION TERMINAL'}
              </span>
            </div>
            <p className="text-sm text-slate-400 font-mono">
              {settings.description || 'Enter PAN credentials to retrieve authorized information.'}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* PAN Input Field */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="pan-input" className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <span className="text-[var(--primary-color)]">[01]</span>
                  <span>ENTER PAN NUMBER</span>
                </label>
                <span className="text-[11px] font-mono text-slate-400">
                  {pan.length}/10 {pan.length === 10 && isValidPanFormat(pan) && <span className="text-[var(--primary-color)]">✓ FORMAT VALID</span>}
                </span>
              </div>

              <div className="relative">
                <input
                  id="pan-input"
                  type="text"
                  value={pan}
                  onChange={handlePanChange}
                  maxLength={10}
                  placeholder="e.g. ABCDE1234F"
                  disabled={isLoading}
                  autoComplete="off"
                  spellCheck="false"
                  className="w-full bg-[#05090d] border-2 border-slate-700 focus:border-[var(--primary-color)] rounded px-4 py-3.5 text-lg font-mono text-white tracking-[0.25em] placeholder:tracking-normal placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-[var(--primary-color)]/40 transition-colors uppercase"
                />
                {pan.length === 10 && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {isValidPanFormat(pan) ? (
                      <CheckCircle2 className="w-5 h-5 text-[var(--primary-color)]" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-amber-500" />
                    )}
                  </div>
                )}
              </div>

              {/* PAN Format Blueprint Helper */}
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-0.5">
                <span>STRUCTURE: [5 LETTERS] + [4 DIGITS] + [1 LETTER]</span>
                <button
                  type="button"
                  onClick={() => setPan('ABCDE1234F')}
                  className="text-slate-400 hover:text-[var(--secondary-color)] underline decoration-dotted transition-colors"
                >
                  Load Sample Format
                </button>
              </div>
            </div>

            {/* Access Key Field */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="access-key-input" className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <span className="text-[var(--primary-color)]">[02]</span>
                  <span>ENTER ACCESS KEY</span>
                  {keyRequired ? (
                    <span className="text-[10px] text-red-400 bg-red-950/40 px-1.5 py-0.2 rounded border border-red-800/40 uppercase">
                      REQUIRED
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-500 bg-slate-800/50 px-1.5 py-0.2 rounded uppercase">
                      OPTIONAL
                    </span>
                  )}
                </label>
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="text-[11px] font-mono text-slate-400 hover:text-[var(--secondary-color)] flex items-center gap-1 transition-colors"
                >
                  {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showKey ? 'MASK' : 'REVEAL'}</span>
                </button>
              </div>

              <div className="relative">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">
                  <Key className="w-4 h-4 text-[var(--secondary-color)]/70" />
                </div>
                <input
                  id="access-key-input"
                  type={showKey ? 'text' : 'password'}
                  value={accessKey}
                  onChange={(e) => {
                    setAccessKey(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder={keyRequired ? 'Enter security access key...' : 'Access key requirement currently disabled'}
                  disabled={isLoading}
                  autoComplete="off"
                  className="w-full bg-[#05090d] border border-slate-700 focus:border-[var(--secondary-color)] rounded pl-10 pr-4 py-3 text-sm font-mono text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-[var(--secondary-color)]/40 transition-colors"
                />
              </div>
            </div>

            {/* Error Message Box */}
            {errorMessage && (
              <div
                id="verification-error-banner"
                className="p-3.5 rounded bg-red-950/40 border border-red-500/50 text-red-300 text-xs font-mono flex items-start gap-3 animate-fadeIn"
              >
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-red-200 uppercase tracking-wider">ERROR DETECTED</div>
                  <p className="leading-relaxed">{errorMessage}</p>
                </div>
              </div>
            )}

            {/* Progress / Step Terminal when Loading */}
            {isLoading && (
              <div className="p-4 rounded bg-[#04080c] border border-[var(--primary-color)]/30 space-y-3 font-mono">
                <div className="flex items-center justify-between text-xs text-[var(--primary-color)]">
                  <span className="flex items-center gap-2">
                    <RotateCw className="w-4 h-4 animate-spin text-[var(--primary-color)]" />
                    <span>QUERY IN PROGRESS...</span>
                  </span>
                  <span>{Math.round(((currentStepIndex + 1) / LOADING_STEPS.length) * 100)}%</span>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-800 h-1.5 rounded overflow-hidden">
                  <div
                    className="bg-[var(--primary-color)] h-full transition-all duration-300 shadow-[0_0_10px_var(--primary-color)]"
                    style={{ width: `${((currentStepIndex + 1) / LOADING_STEPS.length) * 100}%` }}
                  />
                </div>

                <div className="text-xs text-slate-300 flex items-center gap-2">
                  <span className="text-[var(--secondary-color)]">&gt;</span>
                  <span className="text-emerald-400">{LOADING_STEPS[currentStepIndex]}</span>
                  <span className="terminal-cursor" />
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <button
                id="submit-verify-btn"
                type="submit"
                disabled={isLoading}
                className="w-full sm:flex-1 py-3.5 px-6 rounded bg-[var(--primary-color)] hover:bg-[#00e65c] text-black font-display font-bold text-base tracking-wider uppercase flex items-center justify-center gap-2 shadow-lg cyber-glow-primary-hover transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                style={{
                  borderRadius: `${settings.borderRadius || 8}px`,
                }}
              >
                {isLoading ? (
                  <>
                    <RotateCw className="w-5 h-5 animate-spin" />
                    <span>PROCESSING...</span>
                  </>
                ) : (
                  <>
                    <span>{settings.buttonText || 'VERIFY PAN'}</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>

              {(pan || accessKey || errorMessage) && !isLoading && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full sm:w-auto py-3.5 px-5 rounded border border-slate-700 hover:border-slate-500 bg-slate-900/60 hover:bg-slate-800 text-slate-300 font-mono text-xs tracking-wider uppercase transition-colors"
                >
                  RESET FORM
                </button>
              )}
            </div>
          </form>

          {/* Lawful Privacy Notice */}
          <div className="pt-4 border-t border-slate-800/80 text-[11px] font-mono text-slate-400 leading-relaxed">
            <span className="text-amber-400/90 font-bold uppercase mr-1.5">[AUTHORIZATION NOTICE]:</span>
            {settings.privacyNotice ||
              'Use this service only for lawful and authorized verification. Do not submit PAN information belonging to another person without appropriate authorization.'}
          </div>
        </div>
      </div>
    </div>
  );
};
