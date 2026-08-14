import React from 'react';
import { X, Shield, FileText, AlertTriangle } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.tsx';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyModal: React.FC<ModalProps> = ({ isOpen, onClose }) => {
  const { settings } = useTheme();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-2xl max-h-[85vh] bg-[#090f15] border border-[var(--primary-color)]/40 rounded-lg shadow-2xl flex flex-col overflow-hidden cyber-glow-primary">
        {/* Header */}
        <div className="bg-[#0e1720] px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white font-display font-bold text-lg">
            <Shield className="w-5 h-5 text-[var(--primary-color)]" />
            <span>PRIVACY POLICY & DATA INTEGRITY</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 overflow-y-auto font-mono text-xs text-slate-300 leading-relaxed">
          <div className="p-3 bg-amber-950/40 border border-amber-500/40 rounded text-amber-300 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>NON-AFFILIATION NOTICE:</strong> This application is an independent verification tool and is NOT
              affiliated with, endorsed by, or operated on behalf of the Government of India or the Income Tax Department.
            </span>
          </div>

          <h3 className="text-sm font-bold text-[var(--primary-color)] uppercase">1. Information Collection & Usage</h3>
          <p>
            This terminal facilitates point-in-time verification queries. PAN information entered into this interface is
            transmitted securely via encrypted protocols solely to fulfill the requested verification query.
          </p>

          <h3 className="text-sm font-bold text-[var(--primary-color)] uppercase">2. Storage & Retention</h3>
          <p>
            Complete PAN numbers and sensitive personal identifiers are strictly NOT permanently stored in user lookup databases.
            System telemetry and audit trails record only masked identifiers (e.g. AB***4F) for security monitoring and rate limiting.
          </p>

          <h3 className="text-sm font-bold text-[var(--primary-color)] uppercase">3. Authorized Usage Requirement</h3>
          <p>
            Users are explicitly required to hold lawful authorization prior to querying verification information for any entity
            or individual. Unauthorized surveillance or malicious queries are strictly prohibited.
          </p>

          <h3 className="text-sm font-bold text-[var(--primary-color)] uppercase">4. Security Architecture</h3>
          <p>
            All network communication utilizes Transport Layer Security (TLS 1.3). Server endpoints enforce rate-limiting,
            cryptographic token verification, and payload sanitization.
          </p>

          <div className="pt-2 text-slate-500 text-[11px]">
            {settings.contactText || 'For inquiries: ops@pan-verify.internal'}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-[#0b1218] px-6 py-3 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-white font-mono text-xs uppercase transition-colors"
          >
            Acknowledge & Close
          </button>
        </div>
      </div>
    </div>
  );
};

export const TermsModal: React.FC<ModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-2xl max-h-[85vh] bg-[#090f15] border border-[var(--secondary-color)]/40 rounded-lg shadow-2xl flex flex-col overflow-hidden cyber-glow-secondary">
        {/* Header */}
        <div className="bg-[#0e1720] px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white font-display font-bold text-lg">
            <FileText className="w-5 h-5 text-[var(--secondary-color)]" />
            <span>TERMS OF SERVICE & AUTHORIZED ACCESS</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 overflow-y-auto font-mono text-xs text-slate-300 leading-relaxed">
          <h3 className="text-sm font-bold text-[var(--secondary-color)] uppercase">1. Acceptance of Terms</h3>
          <p>
            By accessing or initiating queries on this verification terminal, you agree to be bound by these operational terms
            and confirm that you have valid authorization to process entity identifiers.
          </p>

          <h3 className="text-sm font-bold text-[var(--secondary-color)] uppercase">2. Prohibited Conduct</h3>
          <ul className="list-disc pl-4 space-y-1 text-slate-400">
            <li>Submitting credentials without explicit, verifiable consent from the entity.</li>
            <li>Automated scraping, denial-of-service attempts, or brute-force access key attacks.</li>
            <li>Misrepresenting verification outputs as official government certifications.</li>
          </ul>

          <h3 className="text-sm font-bold text-[var(--secondary-color)] uppercase">3. Service Availability & Accuracy</h3>
          <p>
            Information displayed is strictly reflective of the upstream API response. The terminal makes no warranty regarding
            external gateway uptime or third-party data revisions.
          </p>

          <h3 className="text-sm font-bold text-[var(--secondary-color)] uppercase">4. Access Key Revocation</h3>
          <p>
            Terminal access keys are subject to immediate rotation or revocation by system administrators without prior notice
            upon detection of unusual traffic or policy non-compliance.
          </p>
        </div>

        {/* Footer */}
        <div className="bg-[#0b1218] px-6 py-3 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-white font-mono text-xs uppercase transition-colors"
          >
            Agree & Dismiss
          </button>
        </div>
      </div>
    </div>
  );
};
