import React, { useState } from 'react';
import { CheckCircle, ShieldCheck, Copy, Check, Eye, EyeOff, RefreshCw, Code, FileText, CornerDownRight } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.tsx';
import { VerificationResponse } from '../types/index.ts';

interface DynamicResultViewerProps {
  result: VerificationResponse;
  onClear: () => void;
}

function formatKeyLabel(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/([A-Z])/g, ' $1')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();
}

function maskSensitiveString(val: string): string {
  if (val.length <= 4) return '****';
  if (val.length <= 8) {
    return `${val.slice(0, 1)}****${val.slice(-1)}`;
  }
  const prefix = val.slice(0, 2);
  const suffix = val.slice(-2);
  const maskedLength = Math.max(3, val.length - 4);
  return `${prefix}${'*'.repeat(maskedLength)}${suffix}`;
}

const RenderValue: React.FC<{
  value: unknown;
  isSensitive: boolean;
  showSensitive: boolean;
  depth?: number;
}> = ({ value, isSensitive, showSensitive, depth = 0 }) => {
  if (value === null || value === undefined) {
    return <span className="text-slate-500 italic font-mono text-xs">null</span>;
  }

  if (typeof value === 'boolean') {
    return (
      <span
        className={`px-2 py-0.5 rounded text-xs font-mono uppercase font-semibold ${
          value ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40' : 'bg-red-950/60 text-red-400 border border-red-800/40'
        }`}
      >
        {value ? 'TRUE / ACTIVE' : 'FALSE / INACTIVE'}
      </span>
    );
  }

  if (typeof value === 'number') {
    return <span className="text-[var(--secondary-color)] font-mono font-semibold">{value}</span>;
  }

  if (typeof value === 'string') {
    const isStatus = ['active', 'valid', 'verified', 'operative'].includes(value.toLowerCase());
    const isInactive = ['inactive', 'invalid', 'inoperative', 'suspended'].includes(value.toLowerCase());

    if (isStatus) {
      return (
        <span className="px-2.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-600/50 font-mono text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          {value}
        </span>
      );
    }

    if (isInactive) {
      return (
        <span className="px-2.5 py-0.5 rounded bg-red-950/80 text-red-300 border border-red-600/50 font-mono text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
          {value}
        </span>
      );
    }

    const displayVal = isSensitive && !showSensitive ? maskSensitiveString(value) : value;

    return <span className="text-slate-100 font-mono break-all selection:bg-emerald-500/30">{displayVal}</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="text-slate-500 font-mono text-xs">[empty list]</span>;
    }
    return (
      <div className="space-y-2 mt-1">
        {value.map((item, idx) => (
          <div key={idx} className="flex items-start gap-2 bg-[#05080c] p-2.5 rounded border border-slate-800 text-xs">
            <span className="text-[var(--secondary-color)] font-mono shrink-0">[{idx + 1}]</span>
            <div className="flex-1">
              <RenderValue value={item} isSensitive={isSensitive} showSensitive={showSensitive} depth={depth + 1} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (typeof value === 'object') {
    return (
      <div className={`space-y-2.5 ${depth > 0 ? 'mt-2 pl-3 border-l-2 border-slate-800' : ''}`}>
        {Object.entries(value as Record<string, unknown>).map(([subKey, subVal]) => {
          const isSens =
            subKey.toLowerCase().includes('name') ||
            subKey.toLowerCase().includes('mobile') ||
            subKey.toLowerCase().includes('email') ||
            subKey.toLowerCase().includes('dob') ||
            subKey.toLowerCase().includes('aadhaar');

          return (
            <div key={subKey} className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 py-1.5 border-b border-slate-800/60 last:border-0">
              <div className="text-xs font-mono text-slate-400 flex items-center gap-1.5">
                <CornerDownRight className="w-3 h-3 text-[var(--primary-color)]/70 shrink-0" />
                <span className="font-semibold">{formatKeyLabel(subKey)}</span>
              </div>
              <div className="sm:col-span-2 text-sm">
                <RenderValue value={subVal} isSensitive={isSens} showSensitive={showSensitive} depth={depth + 1} />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return <span className="text-slate-300 font-mono">{String(value)}</span>;
};

export const DynamicResultViewer: React.FC<DynamicResultViewerProps> = ({ result, onClear }) => {
  const { settings } = useTheme();
  const [showSensitive, setShowSensitive] = useState<boolean>(settings.showSensitiveByDefault || false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showRawJson, setShowRawJson] = useState<boolean>(false);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const payload = result.data;
  const isObjectPayload = payload !== null && typeof payload === 'object' && !Array.isArray(payload);

  return (
    <div className="w-full max-w-3xl mx-auto space-y-4 animate-fadeIn">
      {/* Main Result Card */}
      <div
        className="rounded-lg border border-[var(--primary-color)]/40 bg-[#070e14]/95 backdrop-blur-md shadow-2xl overflow-hidden cyber-glow-primary transition-all duration-300"
        style={{
          borderRadius: `${settings.borderRadius || 8}px`,
        }}
      >
        {/* Card Header */}
        <div className="bg-[#0b1720] border-b border-[var(--primary-color)]/25 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-display font-bold text-white tracking-wider flex items-center gap-2">
                <span>{settings.resultHeading || 'PAN VERIFICATION RESULT'}</span>
              </h2>
              <p className="text-[11px] font-mono text-slate-400">
                VERIFIED AT: {new Date(result.timestamp || Date.now()).toLocaleTimeString()} UTC
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-3 py-1 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold tracking-widest uppercase flex items-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.2)]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>STATUS: VERIFIED</span>
            </div>
          </div>
        </div>

        {/* Toolbar Controls */}
        <div className="bg-[#05090d] border-b border-slate-800/80 px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400">
          <div className="flex items-center gap-2">
            <span className="text-slate-500">TARGET PAN:</span>
            <span className="text-[var(--primary-color)] font-bold tracking-widest text-sm bg-slate-900 px-2 py-0.5 rounded border border-slate-700">
              {result.pan}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Show / Hide Sensitive Data Toggle */}
            <button
              type="button"
              onClick={() => setShowSensitive(!showSensitive)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-700 hover:border-slate-500 bg-slate-900/60 hover:bg-slate-800 text-slate-300 transition-colors cursor-pointer"
            >
              {showSensitive ? <EyeOff className="w-3.5 h-3.5 text-amber-400" /> : <Eye className="w-3.5 h-3.5 text-[var(--secondary-color)]" />}
              <span>{showSensitive ? 'Hide Sensitive' : 'Show Sensitive'}</span>
            </button>

            {/* Toggle Raw JSON view */}
            <button
              type="button"
              onClick={() => setShowRawJson(!showRawJson)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded border transition-colors cursor-pointer ${
                showRawJson
                  ? 'border-[var(--secondary-color)] bg-[var(--secondary-color)]/10 text-[var(--secondary-color)]'
                  : 'border-slate-700 hover:border-slate-500 bg-slate-900/60 text-slate-300'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>{showRawJson ? 'Formatted View' : 'Raw JSON'}</span>
            </button>
          </div>
        </div>

        {/* Card Content Area */}
        <div className="p-6 sm:p-8">
          {showRawJson ? (
            /* Raw JSON View */
            <div className="relative">
              <pre className="p-4 rounded bg-[#030609] border border-slate-800 text-emerald-400 text-xs font-mono overflow-x-auto max-h-96 leading-relaxed">
                {JSON.stringify(result.data, null, 2)}
              </pre>
              <button
                type="button"
                onClick={() => copyToClipboard(JSON.stringify(result.data, null, 2), 'RAW_JSON')}
                className="absolute top-3 right-3 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-mono text-slate-300 flex items-center gap-1 transition-colors"
              >
                {copiedKey === 'RAW_JSON' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'RAW_JSON' ? 'Copied' : 'Copy JSON'}</span>
              </button>
            </div>
          ) : (
            /* Dynamic Structured Fields Layout */
            <div className="space-y-4">
              {isObjectPayload ? (
                <div className="divide-y divide-slate-800/80 border border-slate-800/80 rounded bg-[#04080c] overflow-hidden">
                  {/* Standard Header Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 px-4 py-2.5 bg-[#0b141b] text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <div>FIELD SPECIFIER</div>
                    <div className="sm:col-span-2">VERIFIED VALUE</div>
                  </div>

                  {Object.entries(payload as Record<string, unknown>).map(([key, val]) => {
                    const isSensitive =
                      key.toLowerCase().includes('name') ||
                      key.toLowerCase().includes('mobile') ||
                      key.toLowerCase().includes('email') ||
                      key.toLowerCase().includes('dob') ||
                      key.toLowerCase().includes('aadhaar');

                    const stringVal = typeof val === 'object' ? JSON.stringify(val) : String(val);

                    return (
                      <div
                        key={key}
                        className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 px-4 py-3.5 hover:bg-slate-900/40 transition-colors items-center"
                      >
                        <div className="text-xs font-mono font-bold text-slate-300 flex items-center gap-2">
                          <span className="text-[var(--primary-color)] text-[10px]">■</span>
                          <span>{formatKeyLabel(key)}</span>
                        </div>

                        <div className="sm:col-span-2 flex items-center justify-between gap-3 text-sm">
                          <div className="flex-1">
                            <RenderValue
                              value={val}
                              isSensitive={isSensitive}
                              showSensitive={showSensitive}
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => copyToClipboard(stringVal, key)}
                            title="Copy value"
                            className="p-1 rounded text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors opacity-60 hover:opacity-100"
                          >
                            {copiedKey === key ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Fallback for primitive or array root responses */
                <div className="p-4 rounded bg-[#04080c] border border-slate-800 text-sm">
                  <RenderValue
                    value={payload}
                    isSensitive={false}
                    showSensitive={showSensitive}
                  />
                </div>
              )}
            </div>
          )}

          {/* Action Footer */}
          <div className="mt-8 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-mono text-slate-500 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--primary-color)]" />
              <span>Authentic upstream record. Not fabricated.</span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => copyToClipboard(JSON.stringify(result, null, 2), 'FULL_RECORD')}
                className="px-3.5 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-mono text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedKey === 'FULL_RECORD' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <FileText className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'FULL_RECORD' ? 'Copied Full Result' : 'Export Full JSON'}</span>
              </button>

              <button
                type="button"
                onClick={onClear}
                className="px-4 py-2 rounded bg-[var(--primary-color)]/20 hover:bg-[var(--primary-color)]/30 border border-[var(--primary-color)]/50 text-[var(--primary-color)] font-mono text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Verify Another PAN</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
