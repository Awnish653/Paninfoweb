import React from 'react';
import { Terminal, Shield, FileText, Mail } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.tsx';

interface FooterProps {
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenPrivacy, onOpenTerms }) => {
  const { settings } = useTheme();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-[var(--primary-color)]/20 bg-[#060a0e] text-slate-400 py-8 px-4 sm:px-6 lg:px-8 font-mono text-xs z-20 relative">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        {/* Brand & Subtitle */}
        <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[var(--primary-color)]" />
            <span className="font-display font-bold text-slate-200 text-sm tracking-wider">
              {settings.siteName || 'PAN // VERIFY'}
            </span>
          </div>
          <span className="hidden sm:inline text-slate-600">|</span>
          <span className="text-slate-500 text-[11px]">
            {settings.footerText || 'Secure Verification Interface'}
          </span>
        </div>

        {/* Legal Links */}
        <div className="flex flex-wrap items-center justify-center gap-6 text-[11px]">
          <button
            onClick={onOpenPrivacy}
            className="hover:text-[var(--primary-color)] transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5 text-slate-500" />
            <span>Privacy Policy</span>
          </button>

          <button
            onClick={onOpenTerms}
            className="hover:text-[var(--secondary-color)] transition-colors flex items-center gap-1 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-slate-500" />
            <span>Terms of Service</span>
          </button>

          {settings.contactText && (
            <span className="text-slate-500 flex items-center gap-1">
              <Mail className="w-3.5 h-3.5" />
              <span>{settings.contactText}</span>
            </span>
          )}
        </div>

        {/* Copyright & Disclaimer */}
        <div className="text-center md:text-right text-[10px] text-slate-600 space-y-0.5">
          <p>© {currentYear} PAN // VERIFY. All Rights Reserved.</p>
          <p className="text-slate-600">Independent security verification terminal.</p>
        </div>
      </div>
    </footer>
  );
};
