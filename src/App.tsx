import React, { useState, useEffect } from 'react';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { CyberBackground } from './components/CyberBackground.tsx';
import { Header } from './components/Header.tsx';
import { Footer } from './components/Footer.tsx';
import { PanLookupTerminal } from './components/PanLookupTerminal.tsx';
import { DynamicResultViewer } from './components/DynamicResultViewer.tsx';
import { PrivacyModal, TermsModal } from './components/LegalModals.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { VerificationResponse } from './types/index.ts';

const ADMIN_ROUTE_PATH = '/adminawnishbhai';

function MainApplication() {
  const [isAdminView, setIsAdminView] = useState<boolean>(() => {
    return window.location.pathname === ADMIN_ROUTE_PATH || window.location.hash === '#admin';
  });
  const [isPrivacyOpen, setIsPrivacyOpen] = useState<boolean>(false);
  const [isTermsOpen, setIsTermsOpen] = useState<boolean>(false);
  const [verificationResult, setVerificationResult] = useState<VerificationResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Sync route changes
  useEffect(() => {
    const handlePopState = () => {
      setIsAdminView(window.location.pathname === ADMIN_ROUTE_PATH || window.location.hash === '#admin');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openAdmin = () => {
    window.history.pushState(null, '', ADMIN_ROUTE_PATH);
    setIsAdminView(true);
  };

  const closeAdmin = () => {
    window.history.pushState(null, '', '/');
    setIsAdminView(false);
  };

  if (isAdminView) {
    return <AdminPage onExit={closeAdmin} />;
  }

  return (
    <div className="min-h-screen flex flex-col relative text-slate-100 selection:bg-[var(--primary-color)]/30 selection:text-[var(--primary-color)]">
      {/* Dynamic Cyberpunk Ambient Background */}
      <CyberBackground />

      {/* Header */}
      <Header onOpenAdmin={openAdmin} />

      {/* Main Content Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col justify-center items-center relative z-10 space-y-8">
        {!verificationResult ? (
          <PanLookupTerminal
            onVerificationSuccess={(result) => setVerificationResult(result)}
            onClear={() => setVerificationResult(null)}
            isLoading={isLoading}
            setIsLoading={setIsLoading}
          />
        ) : (
          <DynamicResultViewer
            result={verificationResult}
            onClear={() => setVerificationResult(null)}
          />
        )}
      </main>

      {/* Footer */}
      <Footer
        onOpenPrivacy={() => setIsPrivacyOpen(true)}
        onOpenTerms={() => setIsTermsOpen(true)}
      />

      {/* Legal & Policy Modals */}
      <PrivacyModal
        isOpen={isPrivacyOpen}
        onClose={() => setIsPrivacyOpen(false)}
      />
      <TermsModal
        isOpen={isTermsOpen}
        onClose={() => setIsTermsOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <MainApplication />
    </ThemeProvider>
  );
}
