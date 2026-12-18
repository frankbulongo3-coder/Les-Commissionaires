import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy } from 'lucide-react';
import { copyToClipboard } from '../lib/clipboard';

interface CopyButtonProps {
  text?: string | null;
  label?: string;
  copiedLabel?: string;
  className?: string;
  title?: string;
  compact?: boolean;
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  text,
  label = 'Copier',
  copiedLabel = 'Copié',
  className = '',
  title = 'Copier',
  compact = false
}) => {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!text) return null;

  const handleCopy = async () => {
    const success = await copyToClipboard(text);
    setCopied(success);
    setFailed(!success);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCopied(false);
      setFailed(false);
    }, 2000);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={failed ? 'Copie impossible — sélectionnez le texte manuellement' : title}
      aria-label={title}
      className={className || 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 font-bold text-xs transition'}
    >
      {copied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {!compact && (
        <span>{failed ? 'Copie impossible' : copied ? copiedLabel : label}</span>
      )}
    </button>
  );
};
