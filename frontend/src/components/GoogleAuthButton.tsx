import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

interface GoogleAuthButtonProps {
  label: string;
  mode: 'login' | 'register';
  role?: string;
  city?: string;
}

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  label,
  mode,
  role,
  city
}) => {
  const { language, tr } = useApp();
  const [googleStatus, setGoogleStatus] = useState<{ configured: boolean; startUrl: string } | null>(null);

  useEffect(() => {
    let active = true;
    api.auth.googleStatus()
      .then(res => {
        if (!active) return;
        setGoogleStatus({
          configured: Boolean(res?.success && res.configured),
          startUrl: typeof res?.startUrl === 'string' ? res.startUrl : '/api/v1/auth/google/start'
        });
      })
      .catch(() => {
        if (active) {
          setGoogleStatus({
            configured: false,
            startUrl: '/api/v1/auth/google/start'
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleAuth = () => {
    if (!googleStatus?.configured) return;
    const params = new URLSearchParams({ mode });
    if (mode === 'register') {
      if (role) params.set('role', role);
      if (city) params.set('city', city);
      params.set('lang', language);
    }
    window.location.assign(`${googleStatus.startUrl}?${params.toString()}`);
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={handleGoogleAuth}
        disabled={googleStatus?.configured !== true}
        aria-busy={googleStatus === null}
        className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs sm:text-sm transition shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed"
      >
        <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0" aria-hidden="true">
          <path
            fill="#FFC107"
            d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12s5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24s8.955,20,20,20s20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"
          />
          <path
            fill="#FF3D00"
            d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"
          />
          <path
            fill="#4CAF50"
            d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"
          />
          <path
            fill="#1976D2"
            d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"
          />
        </svg>
        <span>{label}</span>
      </button>
      {googleStatus?.configured === false && (
        <p className="text-[10px] text-center text-slate-400">
          {tr(
            'Option Google indisponible pour le moment.',
            'Google sign-in is unavailable right now.',
            'Chaguo la Google halipatikani kwa sasa.'
          )}
        </p>
      )}
    </div>
  );
};
