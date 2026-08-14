import React from 'react';
import { Shield, Terminal, Lock, Cpu } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.tsx';

interface HeaderProps {
  onOpenAdmin: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenAdmin }) => {
  const { settings, systemStatus } = useTheme();

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-[#070b0e]/85 border-b border-[var(--primary-color)]/20 transition-all duration-300">
      {/* Top Banner / Security Ticker */}
      {settings.announcementText && (
        <div className="bg-[#0b1419] border-b border-[var(--primary-color)]/15 px-4 py-1 text-xs text-slate-400 flex items-center justify-between overflow-hidden">
          <div className="flex items-center gap-2 font-mono tracking-wider">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--primary-color)] animate-ping" />
            <span className="text-[var(--primary-color)] text-[10px] uppercase font-bold tracking-widest">[SEC-CHANNEL]</span>
            <span className="truncate">{settings.announcementText}</span>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-500 font-mono">
            <span className="flex items-center gap-1">
              <Cpu className="w-3 h-3 text-[var(--secondary-color)]" />
              <span>TLS 1.3 / AES-256</span>
            </span>
          </div>
        </div>
      )}

      {/* Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo & Identity */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded border border-[var(--primary-color)]/40 bg-[var(--primary-color)]/10 flex items-center justify-center text-[var(--primary-color)] cyber-glow-primary">
            <Terminal className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-lg sm:text-xl tracking-wider text-white cyber-text-glow">
                {settings.logoText || 'PAN // VERIFY'}
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--primary-color)]/15 text-[var(--primary-color)] border border-[var(--primary-color)]/30 uppercase tracking-widest hidden sm:inline-block">
                v2.4.0
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-mono tracking-tight hidden sm:block">
              {settings.subHeading || 'Secure Information Verification Terminal'}
            </p>
          </div>
        </div>

        {/* Status indicator & Admin shortcut */}
        <div className="flex items-center gap-4">
          {/* Status Badge */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0b151a] border border-[var(--primary-color)]/30 text-xs font-mono">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--primary-color)] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--primary-color)]"></span>
            </span>
            <span className="text-[var(--primary-color)] font-semibold tracking-wider text-[11px] sm:text-xs">
              {settings.systemStatusText || `SYSTEM ${systemStatus}`}
            </span>
          </div>

          {/* Discreet Admin Lock Link */}
          <button
            id="admin-access-btn"
            onClick={onOpenAdmin}
            title="Terminal Operations & Admin Management"
            className="p-2 rounded border border-slate-800 hover:border-[var(--primary-color)]/40 text-slate-400 hover:text-[var(--primary-color)] hover:bg-[var(--primary-color)]/10 transition-colors focus:outline-none focus:ring-1 focus:ring-[var(--primary-color)]/50"
          >
            <Lock className="w-4 h-4" />
            <span className="sr-only">Admin Terminal</span>
          </button>
        </div>
      </div>
    </header>
  );
};
