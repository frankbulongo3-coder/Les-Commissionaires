import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Bot, UserCheck, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

interface CustomerServiceWidgetProps {
  onNavigate: (tab: string, param?: string) => void;
}

interface ChatItem {
  id: string;
  sender: 'ai' | 'user' | 'system';
  text: string;
  showHumanHandoff?: boolean;
}

export const CustomerServiceWidget: React.FC<CustomerServiceWidgetProps> = ({ onNavigate }) => {
  const { tr } = useApp();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [supportPhone, setSupportPhone] = useState('+243999228985');
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome-1',
      sender: 'ai',
      text: 'Bonjour ! Je suis l’assistant IA de Les Commissionaires. Posez-moi votre question (réservation Airtel Money, biens immobiliers, véhicules, GPS, documents...) et je vous réponds tout de suite avant de vous connecter à un agent humain si besoin.'
    }
  ]);
  const [typing, setTyping] = useState(false);
  const [connectingAdmin, setConnectingAdmin] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);
  const [pendingConvId, setPendingConvId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.settings.getPublic().then(res => {
      if (res?.success && res.settings?.admin_support_phone) {
        setSupportPhone(res.settings.admin_support_phone);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, typing]);

  const generateAIReply = (query: string): { text: string; handoff: boolean } => {
    const q = query.toLowerCase();

    if (q.includes('airtel') || q.includes('payer') || q.includes('paiement') || q.includes('réserv') || q.includes('reserv') || q.includes('money')) {
      return {
        text: 'Pour régler un rendez-vous, ouvrez « Mon espace » puis l’onglet « Paiements ». Vous pouvez payer en ligne (Airtel Money / Orange Money) ou envoyer une capture d’écran de votre paiement. Après confirmation du paiement, le commissionnaire ou l’administration valide la visite et les coordonnées GPS se débloquent.',
        handoff: true
      };
    }

    if (q.includes('carte rose') || q.includes('plaque') || q.includes('déclaration') || q.includes('declaration') || q.includes('document') || q.includes('voiture') || q.includes('auto')) {
      return {
        text: 'Sur la page Automobile, vous pouvez filtrer les véhicules par documents disponibles : Carte Rose, Déclaration en douane et Plaque d’immatriculation. Un commissionnaire certifié vérifie toujours les documents originaux lors de l’inspection.',
        handoff: true
      };
    }

    if (q.includes('gps') || q.includes('adresse') || q.includes('localisation') || q.includes('quartier') || q.includes('immo') || q.includes('maison') || q.includes('parcelle')) {
      return {
        text: 'Sur la page Immobilier, vous pouvez filtrer par Ville et par Quartier (Goma, Kinshasa, Bukavu, Lubumbashi, etc.). Pour protéger la confidentialité des propriétaires, les coordonnées GPS exactes sont débloquées après paiement et validation de la visite par le commissionnaire ou l’administration.',
        handoff: true
      };
    }

    if (q.includes('commission') || q.includes('tarif') || q.includes('prix') || q.includes('frais')) {
      return {
        text: 'Nos barèmes sont transparents : 5% sur les ventes immobilières et l’équivalent d’1 mois de loyer pour les baux résidentiels, avec traçabilité et sécurité complète sur la plateforme.',
        handoff: true
      };
    }

    if (q.includes('agent') || q.includes('humain') || q.includes('parler') || q.includes('aide') || q.includes('contact')) {
      return {
        text: 'Je peux vous mettre en relation directe avec un agent humain Les Commissionaires dès maintenant ! Cliquez sur l’un des boutons ci-dessous pour ouvrir le chat ou contacter le support.',
        handoff: true
      };
    }

    return {
      text: 'Merci pour votre message ! Voici comment je peux vous orienter : vous pouvez rechercher un bien par ville/quartier, réserver via Airtel Money (+243999228985), ou filtrer les véhicules par documents (Carte Rose, Déclaration, Plaque). Souhaitez-vous que je vous connecte maintenant à un agent humain ?',
      handoff: true
    };
  };

  const sendUserMessage = (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text) return;
    setInput('');
    const userMsg: ChatItem = { id: `u-${Date.now()}`, sender: 'user', text };
    setMessages(prev => [...prev, userMsg]);
    setTyping(true);

    setTimeout(() => {
      const reply = generateAIReply(text);
      setMessages(prev => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: reply.text,
          showHumanHandoff: reply.handoff
        }
      ]);
      setTyping(false);
    }, 550);
  };

  const connectHumanAgent = async () => {
    if (!user) {
      setOpen(false);
      onNavigate('login');
      return;
    }

    setConnectingAdmin(true);
    setCountdownSec(30);

    try {
      const lastUserMsg = [...messages].reverse().find(m => m.sender === 'user')?.text || '';
      const cleanNote = lastUserMsg.replace(/[0-9]/g, '').trim();
      const supportText = cleanNote
        ? `Demande Service Client IA : ${cleanNote}`
        : 'Bonjour, je souhaite discuter avec un agent administrateur.';

      const res = await api.messaging.sendMessage({
        recipient_id: 'usr-admin-01',
        message_text: supportText
      });

      if (res?.success && res.conversation_id) {
        setPendingConvId(res.conversation_id);
      }

      setMessages(prev => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          sender: 'system',
          text: 'Demande transmise à l’administrateur. Validation et transfert vers le chat Admin en cours...'
        }
      ]);
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          sender: 'system',
          text: 'Connexion au chat administrateur en cours...'
        }
      ]);
    }
  };

  useEffect(() => {
    if (countdownSec === null) return;
    if (countdownSec <= 0) {
      setConnectingAdmin(false);
      setCountdownSec(null);
      setOpen(false);
      onNavigate('dashboard', 'messages');
      return;
    }

    const timer = setTimeout(() => {
      setCountdownSec(prev => (prev !== null ? prev - 1 : null));
    }, 1000);

    // Poll every 3s to check if admin has already replied/validated the chat
    let pollTimer: ReturnType<typeof setTimeout> | undefined;
    if (pendingConvId && countdownSec % 3 === 0) {
      pollTimer = setTimeout(async () => {
        try {
          const res = await api.messaging.getMessages(pendingConvId);
          const msgs = res?.messages || [];
          const adminReplied = msgs.some((m: any) => m.sender_id !== user?.id);
          if (adminReplied) {
            setConnectingAdmin(false);
            setCountdownSec(null);
            setOpen(false);
            onNavigate('dashboard', 'messages');
          }
        } catch {
          // Ignore poll errors
        }
      }, 200);
    }

    return () => {
      clearTimeout(timer);
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [countdownSec, pendingConvId]);

  const whatsappDigits = supportPhone.replace(/[^0-9]/g, '') || '243999228985';

  return (
    <>
      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        className="fixed bottom-20 md:bottom-6 right-4 z-40 flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xl border border-emerald-400/40 transition"
        aria-label="Service Client IA"
      >
        <Bot className="w-4 h-4" />
        <span>{tr('Service Client IA', 'AI Support', 'Msaada wa IA')}</span>
      </button>

      {/* AI Customer Service Drawer */}
      {open && (
        <div className="fixed bottom-36 md:bottom-20 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[70vh]">
          {/* Header */}
          <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
                <Bot className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <h4 className="font-bold text-xs">Service Client — Assistant IA</h4>
                <p className="text-[10px] text-emerald-300">Réponse IA instantanée • Agent humain disponible</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Topic Chips */}
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex gap-1.5 overflow-x-auto">
            {[
              'Payer via Airtel Money',
              'Documents véhicule',
              'Quartiers & GPS',
              'Parler à un agent humain'
            ].map(topic => (
              <button
                key={topic}
                type="button"
                onClick={() => sendUserMessage(topic)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-emerald-500 text-[10px] font-semibold text-slate-700"
              >
                {topic}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate('payments');
              }}
              className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
            >
              Ouvrir mes paiements
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {messages.map(m => (
              <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-sm'
                      : m.sender === 'system'
                      ? 'bg-amber-50 text-amber-900 rounded-bl-sm border border-amber-200 font-semibold'
                      : 'bg-slate-100 text-slate-800 rounded-bl-sm border border-slate-200'
                  }`}
                >
                  {m.text}
                </div>

                {m.showHumanHandoff && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={connectHumanAgent}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{tr('Connecter un Agent Humain', 'Connect Human Agent', 'Unganisha na Wakala')}</span>
                    </button>
                    <a
                      href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent('Bonjour Service Client Les Commissionaires, je souhaite parler à un agent.')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                )}
              </div>
            ))}

            {typing && (
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-100 text-slate-500 text-[11px]">
                <MessageCircle className="w-3.5 h-3.5 animate-pulse text-emerald-600" />
                <span>L’assistant IA rédige...</span>
              </div>
            )}

            {connectingAdmin && countdownSec !== null && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                <div className="flex items-center justify-between font-bold text-[11px]">
                  <span>Validation Admin en cours...</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-mono">
                    {countdownSec}s
                  </span>
                </div>
                <p className="text-[11px] text-emerald-700">
                  Vous serez transféré automatiquement vers le chat Administrateur dès validation ou à la fin du compte à rebours.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setConnectingAdmin(false);
                    setCountdownSec(null);
                    setOpen(false);
                    onNavigate('dashboard', 'messages');
                  }}
                  className="w-full py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px]"
                >
                  Ouvrir le chat maintenant
                </button>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={e => {
              e.preventDefault();
              sendUserMessage();
            }}
            className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={tr('Posez votre question à l’IA...', 'Ask the AI assistant...', 'Uliza msaidizi wa IA...')}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40"
              aria-label="Envoyer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
