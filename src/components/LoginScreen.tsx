import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, HelpCircle, Loader2, Mail, Minus, Square, X } from 'lucide-react';
import { AppLanguage, AppSettings } from '../types';

interface LoginScreenProps {
  settings: AppSettings;
  onLoginSuccess: (nextSettings: AppSettings) => void;
  onChangeLanguage: (lang: AppLanguage) => Promise<void>;
}

const SUPPORT_EMAIL = 'yokendrydariel2009.oficial@gmail.com';

/* ─── Google "G" Icon (official colours) ─── */
const GoogleIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

export const LoginScreen: React.FC<LoginScreenProps> = ({ settings, onLoginSuccess }) => {
  const isEs = settings.appLanguage === 'es';

  const [isMaximized, setIsMaximized] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showSupportModal, setShowSupportModal] = useState(false);
  const [problemDetails, setProblemDetails] = useState('');

  useEffect(() => {
    window.hodowApi?.window?.isMaximized().then(setIsMaximized).catch(() => {});
    const off = window.hodowApi?.window?.onMaximizedChanged?.(setIsMaximized);
    return () => {
      off?.();
    };
  }, []);

  const handleGoogleClick = async () => {
    if (googleLoading) return;
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      const res = await window.hodowApi.auth.googleOAuth();
      if (res.ok && res.settings) {
        onLoginSuccess(res.settings);
        return;
      }
      if (res.error === 'AUTH_WINDOW_CLOSED' || res.error === 'AUTH_CANCELLED') {
        setErrorMsg(
          isEs
            ? 'Cerraste o cancelaste la ventana de Google. Puedes intentarlo de nuevo.'
            : 'Google sign-in window was closed or cancelled. Please try again.'
        );
        return;
      }
      if (res.error === 'AUTH_TIMEOUT') {
        setErrorMsg(
          isEs
            ? 'El tiempo de espera expiró. Inténtalo de nuevo.'
            : 'Sign-in timed out. Please try again.'
        );
        return;
      }
      setErrorMsg(
        isEs
          ? 'No se pudo completar el inicio de sesión con Google.'
          : 'Could not complete Google sign-in.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleCancelGoogle = async () => {
    await window.hodowApi?.auth?.cancelGoogleOAuth?.();
  };

  const handleOpenGmailSupport = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = isEs
      ? 'Soporte HoDow IA Desk — Problema para iniciar sesión'
      : 'HoDow IA Desk Support — Sign-in issue';
    const bodyText = problemDetails.trim()
      ? problemDetails.trim()
      : isEs
      ? 'Hola, tengo un problema al intentar iniciar sesión con Google en HoDow IA Desk:\n\n'
      : 'Hi, I am having trouble signing in with Google on HoDow IA Desk:\n\n';

    const gmailUrl = new URL('https://mail.google.com/mail/');
    gmailUrl.searchParams.set('view', 'cm');
    gmailUrl.searchParams.set('fs', '1');
    gmailUrl.searchParams.set('to', SUPPORT_EMAIL);
    gmailUrl.searchParams.set('su', subject);
    gmailUrl.searchParams.set('body', bodyText);

    window.hodowApi?.util?.openExternal(gmailUrl.toString());
    setShowSupportModal(false);
    setProblemDetails('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black text-white flex flex-col select-none overflow-hidden">
      {/* Subtle bottom blue-teal gradient — identical feel to reference */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-x-0 bottom-0 h-[55%]"
          style={{
            background:
              'radial-gradient(ellipse 70% 60% at 20% 110%, rgba(20,80,110,0.55) 0%, transparent 70%), ' +
              'radial-gradient(ellipse 70% 65% at 80% 110%, rgba(18,55,120,0.52) 0%, transparent 72%), ' +
              'radial-gradient(ellipse 100% 50% at 50% 100%, rgba(10,30,55,0.5) 0%, transparent 80%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[48%] opacity-30"
          style={{
            backgroundImage: 'radial-gradient(rgba(140,200,255,0.25) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
            maskImage: 'radial-gradient(ellipse 90% 80% at 50% 100%, black 10%, transparent 80%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 90% 80% at 50% 100%, black 10%, transparent 80%)',
          }}
        />
      </div>

      {/* Title-bar window controls */}
      <header className="titlebar-drag absolute top-0 right-0 z-30 h-9 flex items-center px-2">
        <div className="titlebar-no-drag flex items-center text-white/40">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => window.hodowApi?.window?.minimize()}
            className="w-9 h-7 hover:bg-white/10 hover:text-white/80 flex items-center justify-center rounded transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={async () => {
              const n = await window.hodowApi?.window?.toggleMaximize();
              if (typeof n === 'boolean') setIsMaximized(n);
            }}
            className="w-9 h-7 hover:bg-white/10 hover:text-white/80 flex items-center justify-center rounded transition-colors cursor-pointer"
          >
            {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => window.hodowApi?.window?.close()}
            className="w-9 h-7 hover:bg-red-500 hover:text-white flex items-center justify-center rounded transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main centred content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-[360px] flex flex-col items-center">
          {/* Logo */}
          <img
            src="./hodow_logo.png"
            alt="HoDow IA Desk"
            draggable={false}
            className="w-12 h-12 object-contain brightness-0 invert drop-shadow-[0_0_20px_rgba(255,255,255,0.18)] mb-7"
          />

          {/* Title */}
          <h1 className="text-[22px] font-semibold tracking-[-0.015em] text-white mb-8 text-center">
            {isEs ? 'Bienvenido a HoDow IA Desk!' : 'Welcome to HoDow IA Desk!'}
          </h1>

          {/* Only Google Sign-In */}
          <div className="w-full flex flex-col gap-2.5">
            <button
              type="button"
              disabled={googleLoading}
              onClick={handleGoogleClick}
              className="w-full h-11 rounded-full bg-[#3B72F6] hover:bg-[#4a7fff] active:scale-[0.985] text-white font-medium text-[14px] flex items-center justify-center gap-2.5 transition-all duration-150 cursor-pointer disabled:opacity-75 shadow-[0_2px_16px_rgba(59,114,246,0.4)]"
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <GoogleIcon size={18} />
              )}
              <span>
                {googleLoading
                  ? isEs
                    ? 'Esperando a Google...'
                    : 'Waiting for Google...'
                  : isEs
                  ? 'Continuar con Google'
                  : 'Continue with Google'}
              </span>
            </button>

            {googleLoading && (
              <button
                type="button"
                onClick={handleCancelGoogle}
                className="w-full h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.11] text-white/70 hover:text-white text-[12.5px] font-medium transition-colors cursor-pointer"
              >
                {isEs ? 'Cancelar' : 'Cancel'}
              </button>
            )}

            {errorMsg && (
              <p className="text-center text-[12px] text-red-400/90 mt-1 leading-relaxed">
                {errorMsg}
              </p>
            )}
          </div>

          {/* Help link */}
          <div className="mt-8 flex flex-col items-center">
            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              className="flex items-center gap-1.5 text-[12px] text-white/40 hover:text-white/75 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{isEs ? '¿Necesitas ayuda para entrar?' : 'Having trouble signing in?'}</span>
            </button>
          </div>
        </div>
      </main>

      {/* Gmail Support Modal */}
      {showSupportModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowSupportModal(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleOpenGmailSupport}
            className="w-full max-w-[400px] rounded-2xl bg-[#131418] border border-white/[0.1] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.8)] flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#3B72F6]/15 border border-[#3B72F6]/30 flex items-center justify-center text-[#60A5FA]">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[15px] font-semibold text-white">
                    {isEs ? 'Soporte por Gmail' : 'Gmail Support'}
                  </h2>
                  <p className="text-[11.5px] text-white/45">{SUPPORT_EMAIL}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="text-white/40 hover:text-white p-1 rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[12.5px] text-white/65 leading-relaxed">
              {isEs
                ? 'Serás dirigido a Gmail para enviar tu mensaje directamente al soporte. Describe el problema que estás teniendo:'
                : 'You will be redirected to Gmail to contact support directly. Describe the issue you are having:'}
            </p>

            <textarea
              autoFocus
              rows={4}
              value={problemDetails}
              onChange={(e) => setProblemDetails(e.target.value)}
              placeholder={
                isEs
                  ? 'Ej: Al hacer clic en Continuar con Google me aparece...'
                  : 'Ex: When clicking Continue with Google I get...'
              }
              className="w-full rounded-xl bg-[#090A0D] border border-white/[0.1] focus:border-[#3B72F6] p-3 text-[13px] text-white placeholder-white/25 outline-none resize-none transition-colors"
            />

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="h-9 px-4 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[12.5px] font-medium text-white/75 transition-colors cursor-pointer"
              >
                {isEs ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="h-9 px-5 rounded-full bg-[#3B72F6] hover:bg-[#4a7fff] text-[12.5px] font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-[0_2px_12px_rgba(59,114,246,0.35)]"
              >
                <span>{isEs ? 'Abrir Gmail' : 'Open Gmail'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
