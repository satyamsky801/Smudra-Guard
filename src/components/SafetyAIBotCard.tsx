import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import type {
  AISafetyBrief,
  AlarmTrigger,
  CapsizeRiskAssessment,
  MarineTelemetry,
  OperationMode,
  SafeHarborPoint,
} from '../types/marine';
import type { NearestCoastGuardResult } from '../utils/coastGuard';

export interface SafetyChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  source?: 'gemini' | 'offline-rules';
}

const QUICK_PROMPTS = [
  'Is it safe to anchor here?',
  'How to handle 3m waves?',
  'Direction to nearest port',
  'Shallow reef escape steps',
];

interface SafetyAIBotCardProps {
  liveBrief: AISafetyBrief;
  isEnhancingBrief: boolean;
  briefSource: 'gemini' | 'offline-rules';
  messages: SafetyChatMessage[];
  isSendingChat: boolean;
  telemetry: MarineTelemetry;
  capsizeRisk: CapsizeRiskAssessment;
  alarms: AlarmTrigger[];
  safeHarbor: SafeHarborPoint;
  nearestICG: NearestCoastGuardResult;
  mode: OperationMode;
  onRefreshGeminiBrief: () => void;
  onSendMessage: (question: string) => void;
}

export const SafetyAIBotCard: React.FC<SafetyAIBotCardProps> = ({
  liveBrief,
  isEnhancingBrief,
  briefSource,
  messages,
  isSendingChat,
  nearestICG,
  onRefreshGeminiBrief,
  onSendMessage,
}) => {
  const [input, setInput] = useState('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, isSendingChat]);

  const speakText = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.pitch = 1.0;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSendingChat) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const handleQuickChip = (prompt: string) => {
    if (isSendingChat) return;
    onSendMessage(prompt);
  };

  const briefSpeakText =
    liveBrief.spokenSummary ||
    `${liveBrief.headline}. ${liveBrief.bullets.map((b) => `${b.title}: ${b.guidance}`).join(' ')}`;

  return (
    <section
      aria-label="SamudraGuard Safety AI Bot"
      className="rounded-2xl border border-[#CBD8E4] dark:border-[#17D1D8]/30 bg-white dark:bg-[#0B2038] shadow-sm overflow-hidden flex flex-col"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E3ECF3] dark:border-[#163354] bg-[#F7FAFD] dark:bg-[#081A2E] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-4 h-4 text-[#0A7B83] dark:text-[#17D1D8] shrink-0" />
          <h2 className="text-sm font-extrabold text-[#07192E] dark:text-[#EAF4FA] truncate">
            SamudraGuard Safety AI Bot
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => speakText('live-brief', briefSpeakText)}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              speakingId === 'live-brief'
                ? 'bg-[#DC2626] text-white'
                : 'bg-[#EEF8FA] text-[#0A7B83] border border-[#BFE6EB] hover:bg-[#DCF1F5] dark:bg-[#17D1D8]/15 dark:text-[#17D1D8] dark:border-[#17D1D8]/40'
            }`}
          >
            {speakingId === 'live-brief' ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            {speakingId === 'live-brief' ? 'Stop Voice' : 'Read Aloud'}
          </button>

          <button
            type="button"
            onClick={onRefreshGeminiBrief}
            disabled={isEnhancingBrief}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#07192E] hover:bg-[#0E2B4D] dark:bg-[#17D1D8] dark:hover:bg-[#33DFE6] text-white dark:text-[#07192E] text-xs font-bold whitespace-nowrap transition-colors disabled:opacity-55 cursor-pointer"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isEnhancingBrief ? 'animate-spin' : ''}`} />
            {isEnhancingBrief ? 'Syncing AI...' : 'AI Brief'}
          </button>
        </div>
      </div>

      {/* Live Auto-Updated Survival Directives */}
      <div className="p-4 border-b border-[#E3ECF3] dark:border-[#163354] space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-4 h-4 text-[#0A7B83] dark:text-[#17D1D8] shrink-0" />
            <h3 className="text-xs sm:text-sm font-extrabold text-[#07192E] dark:text-white truncate">
              {liveBrief.headline}
            </h3>
          </div>
          <span
            className={`text-[11px] font-mono font-bold whitespace-nowrap ${
              liveBrief.advisoryLevel === 'DANGER'
                ? 'text-[#DC2626] dark:text-[#F87171]'
                : liveBrief.advisoryLevel === 'CAUTION'
                  ? 'text-[#B45309] dark:text-[#FBBF24]'
                  : 'text-[#065F46] dark:text-[#34D399]'
            }`}
          >
            {liveBrief.advisoryLevel}
          </span>
        </div>

        <ol className="space-y-2">
          {liveBrief.bullets.slice(0, 3).map((item, idx) => (
            <li
              key={`${item.title}-${idx}`}
              className="p-2.5 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#07192E] dark:text-[#EAF4FA]">
                  0{idx + 1}. {item.title}
                </span>
                <span
                  className={`text-[10px] font-mono font-semibold ${
                    item.urgency === 'HIGH'
                      ? 'text-[#DC2626] dark:text-[#F87171]'
                      : item.urgency === 'MEDIUM'
                        ? 'text-[#B45309] dark:text-[#FBBF24]'
                        : 'text-[#0A7B83] dark:text-[#17D1D8]'
                  }`}
                >
                  {item.urgency}
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#2A455E] dark:text-[#C5DDF0]">
                {item.guidance}
              </p>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#526D86] dark:text-[#7E9FBA]">
          <span className="inline-flex items-center gap-1">
            {briefSource === 'offline-rules' && <WifiOff className="w-3 h-3 text-[#E5B358]" />}
            {briefSource === 'gemini'
              ? 'Gemini AI Co-Pilot Active'
              : 'Instant Maritime Survival Engine (Offline-Ready)'}
          </span>
          <span>
            ICG Cover: {nearestICG.station.shortName} ({nearestICG.distanceNm.toFixed(1)} NM)
          </span>
        </div>
      </div>

      {/* Interactive Fisherman Quick-Tap Questions */}
      <div className="px-4 pt-3 pb-2 bg-[#F9FCFF] dark:bg-[#091C32]">
        <div className="text-[11px] font-semibold text-[#4C647B] dark:text-[#8FB0CA] mb-2">
          Quick Deck Questions
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleQuickChip(prompt)}
              disabled={isSendingChat}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-[#0D2542] text-[#07192E] dark:text-[#CFE5F7] border border-[#CBD8E4] dark:border-[#1E3F66] hover:border-[#0A7B83] dark:hover:border-[#17D1D8] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Conversation Stream */}
      <div className="px-4 py-3 space-y-2.5 max-h-[240px] overflow-y-auto bg-[#F9FCFF] dark:bg-[#091C32]">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#07192E] text-white dark:bg-[#17D1D8] dark:text-[#07192E] font-medium'
                  : 'bg-white dark:bg-[#0D2542] text-[#173049] dark:text-[#DCECF9] border border-[#DCE6F0] dark:border-[#1D3E63]'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.text}</p>
              {msg.role === 'assistant' && (
                <div className="mt-1.5 pt-1.5 border-t border-[#E6EFF6] dark:border-[#18375A] flex items-center justify-between gap-3">
                  <span className="text-[10px] font-mono text-[#5D7790] dark:text-[#7FA2BE]">
                    {msg.source === 'gemini' ? 'Gemini AI' : 'Offline Protocol'} · {msg.timestamp}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakText(msg.id, msg.text)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0A7B83] dark:text-[#17D1D8] hover:underline cursor-pointer"
                  >
                    {speakingId === msg.id ? (
                      <>
                        <VolumeX className="w-3 h-3" /> Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3" /> Read Aloud
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {isSendingChat && (
          <div className="flex items-start">
            <div className="rounded-xl px-3 py-2 text-xs font-mono text-[#0A7B83] dark:text-[#17D1D8] bg-white dark:bg-[#0D2542] border border-[#DCE6F0] dark:border-[#1D3E63]">
              Analyzing live depth, swell, and coast guard vectors...
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Ask Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-[#E3ECF3] dark:border-[#163354] bg-white dark:bg-[#0B2038] flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about anchoring, wave steering, fuel or port..."
          aria-label="Ask SamudraGuard Safety AI Bot"
          className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#CBD8E4] dark:border-[#1E3F66] bg-[#F8FBFE] dark:bg-[#07192E] text-xs sm:text-sm text-[#07192E] dark:text-[#EAF4FA] placeholder:text-[#6B859D] focus:outline-none focus:ring-2 focus:ring-[#17D1D8]"
        />
        <button
          type="submit"
          disabled={!input.trim() || isSendingChat}
          aria-label="Send safety question"
          className="min-h-[42px] min-w-[44px] px-3.5 rounded-xl bg-[#07192E] hover:bg-[#0E2B4D] dark:bg-[#17D1D8] dark:hover:bg-[#33DFE6] text-white dark:text-[#07192E] inline-flex items-center justify-center gap-1.5 text-xs font-bold disabled:opacity-45 transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>
    </section>
  );
};
