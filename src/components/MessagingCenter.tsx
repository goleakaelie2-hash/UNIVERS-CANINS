import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Sparkles } from 'lucide-react';
import { ChatMessage, Conversation, UserAccount } from '../types';
import { sendChatMessage, subscribeMessages } from '../lib/firestoreService';

interface MessagingCenterProps {
  user: UserAccount;
  conversations: Conversation[];
  activeConvId: string | null;
  onSelectConv: (convId: string) => void;
  onSendWsChat?: (targetUid: string, convId: string, text: string) => void;
}

export const MessagingCenter: React.FC<MessagingCenterProps> = ({
  user,
  conversations,
  activeConvId,
  onSelectConv,
  onSendWsChat,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeConv =
    conversations.find((c) => c.id === activeConvId) || conversations[0] || null;

  useEffect(() => {
    if (!activeConv) {
      setMessages([]);
      return;
    }
    const unsub = subscribeMessages(activeConv.id, setMessages);
    return () => unsub();
  }, [activeConv?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !draft.trim() || sending) return;
    const text = draft.trim();
    setDraft('');
    setSending(true);
    try {
      await sendChatMessage({
        convId: activeConv.id,
        senderId: user.uid,
        senderName: user.displayName,
        text,
      });
      const targetUid =
        activeConv.clientId === user.uid ? activeConv.proOwnerId : activeConv.clientId;
      if (onSendWsChat) {
        onSendWsChat(targetUid, activeConv.id, text);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-180px)] min-h-[520px]">
      {/* Conversation List */}
      <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none overflow-hidden flex flex-col">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
          <h2 className="text-sm font-bold font-display text-slate-900 dark:text-white">
            Discussions
          </h2>
          <span className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
            {conversations.length}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-neutral-400">
              Aucune conversation pour le moment. Contactez un dresseur, un vétérinaire ou une boutique depuis son profil.
            </div>
          ) : (
            conversations.map((conv) => {
              const selected = activeConv?.id === conv.id;
              const partnerName =
                conv.clientId === user.uid
                  ? conv.proName
                  : conv.clientName || 'Client Univers Canin';
              return (
                <button
                  key={conv.id}
                  onClick={() => onSelectConv(conv.id)}
                  className={`w-full text-left p-3.5 transition-colors flex items-start gap-3 min-h-[68px] ${
                    selected
                      ? 'bg-[#D4AF37]/12'
                      : 'hover:bg-slate-50 dark:hover:bg-[#232323]'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 dark:bg-[#232323] border border-[#D4AF37]/30 flex items-center justify-center shrink-0 text-[#9A6F09] dark:text-[#D4AF37] font-bold text-sm">
                    {partnerName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {partnerName}
                      </span>
                      {conv.updatedAt && (
                        <span className="text-[10px] text-slate-400 dark:text-neutral-500 shrink-0 tabular-nums">
                          {new Date(conv.updatedAt).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                      {conv.lastMessage || 'Nouvelle discussion'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Chat Pane */}
      <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none overflow-hidden flex flex-col">
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 text-[#9A6F09] dark:text-[#D4AF37] flex items-center justify-center mb-3">
              <MessageSquare className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Messagerie temps réel
            </h3>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1 max-w-xs">
              Sélectionnez une discussion à gauche ou cliquez sur « Contacter » sur la fiche d’un professionnel.
            </p>
          </div>
        ) : (
          <>
            <div className="px-4 py-3.5 bg-slate-50 dark:bg-[#141414] border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 text-[#9A6F09] dark:text-[#D4AF37] flex items-center justify-center font-bold text-xs">
                  {(activeConv.clientId === user.uid
                    ? activeConv.proName
                    : activeConv.clientName || 'Client'
                  )
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {activeConv.clientId === user.uid
                      ? activeConv.proName
                      : activeConv.clientName || 'Client'}
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    Messagerie directe sécurisée
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC] dark:bg-[#111111]">
              {messages.length === 0 ? (
                <div className="text-center text-xs text-slate-400 dark:text-neutral-500 py-8">
                  Démarrez la conversation en envoyant votre premier message.
                </div>
              ) : (
                messages.map((m) => {
                  const mine = m.senderId === user.uid;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          mine
                            ? 'bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#0D0D0D] font-medium rounded-br-sm'
                            : 'bg-white dark:bg-[#232323] text-slate-900 dark:text-neutral-100 border border-slate-200 dark:border-white/10 shadow-xs dark:shadow-none rounded-bl-sm'
                        }`}
                      >
                        {m.text}
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-neutral-500 mt-1 px-1 tabular-nums">
                        {m.senderName}
                        {m.createdAt
                          ? ` · ${new Date(m.createdAt).toLocaleTimeString('fr-FR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : ''}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="p-3 bg-slate-50 dark:bg-[#141414] border-t border-slate-200 dark:border-white/10 flex items-center gap-2.5"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Écrivez votre message..."
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-sm text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                className="min-w-[44px] min-h-[44px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#B8860B] text-[#0D0D0D] font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                aria-label="Envoyer"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline text-xs">Envoyer</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
