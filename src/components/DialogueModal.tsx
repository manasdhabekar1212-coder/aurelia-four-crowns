import { useState } from 'react';
import { Send, X } from 'lucide-react';
import { DialogueMessage, Kingdom, NpcProfile, PlayerStats, RankId, WeatherKind } from '../game/types';
import { RANK_INFO, getTemperatureC, getWeatherLabel } from '../game/worldData';
import { apiUrl } from '../game/serverConfig';

interface DialogueModalProps {
  npc: NpcProfile;
  kingdom: Kingdom;
  weather: WeatherKind;
  timeOfDay: number;
  stats: PlayerStats;
  rankId: RankId;
  playerName: string;
  onApplyEffects: (effects: {
    gold?: number;
    influence?: number;
    might?: number;
    diplomacy?: number;
    reputation?: number;
    tradeDone?: boolean;
    battleDone?: boolean;
  }, note?: string) => void;
  onClose: () => void;
}

export default function DialogueModal({
  npc,
  kingdom,
  weather,
  timeOfDay,
  stats,
  rankId,
  playerName,
  onApplyEffects,
  onClose,
}: DialogueModalProps) {
  const [messages, setMessages] = useState<DialogueMessage[]>([
    { role: 'npc', text: npc.greeting, timestamp: Date.now() },
  ]);
  const [suggested, setSuggested] = useState<string[]>([
    `What news stirs in ${npc.settlementName}?`,
    'How can I earn greater standing in this kingdom?',
    'Have you heard rumors of any hidden secrets nearby?',
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;
    setErrorMsg(null);
    setInput('');
    const nextHist = [...messages, { role: 'player' as const, text: clean, timestamp: Date.now() }];
    setMessages(nextHist);
    setLoading(true);

    try {
      const hour = Math.floor(timeOfDay);
      const res = await fetch(apiUrl('/api/npc/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          npc: {
            name: npc.name,
            role: npc.role,
            settlementName: npc.settlementName,
            kingdomId: npc.kingdomId,
            personality: npc.personality,
            mood: npc.mood,
            loyalty: npc.loyalty,
          },
          player: {
            name: playerName || 'Traveler',
            rankTitle: RANK_INFO[rankId].title,
            gold: stats.gold,
            influence: stats.influence,
            might: stats.might,
            reputation: stats.reputation[npc.kingdomId],
          },
          world: {
            kingdomName: kingdom.name,
            weatherLabel: getWeatherLabel(weather),
            temperatureC: getTemperatureC(kingdom, timeOfDay, weather),
            timeLabel: `${String(hour).padStart(2, '0')}:00`,
          },
          message: clean,
          history: nextHist.slice(-6),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not reach the NPC dialogue service.');
      } else {
        setMessages((prev) => [...prev, { role: 'npc', text: data.reply, timestamp: Date.now() }]);
        if (Array.isArray(data.suggestedReplies) && data.suggestedReplies.length) {
          setSuggested(data.suggestedReplies);
        }
        if (data.effects) {
          onApplyEffects({
            gold: data.effects.gold,
            influence: data.effects.influence,
            diplomacy: data.effects.diplomacy,
            reputation: data.effects.reputation,
          });
        }
      }
    } catch {
      setErrorMsg('Network error reaching the server dialogue route.');
    } finally {
      setLoading(false);
    }
  };

  // Grounded gameplay actions based on role
  const quickTrade = () => {
    const bonus = rankId === 'rich_merchant' ? 280 : rankId === 'guild_trader' ? 200 : 140;
    onApplyEffects({ gold: bonus, influence: 4, reputation: 4, tradeDone: true }, `Caravan trade completed (+${bonus} Gold).`);
    setMessages((prev) => [
      ...prev,
      { role: 'system', text: `Trade concluded with ${npc.name}: +${bonus} Gold, +4 Influence, +4 Reputation.`, timestamp: Date.now() },
    ]);
  };

  const quickCounsel = () => {
    onApplyEffects({ influence: 8, diplomacy: 5, reputation: 6 }, 'Diplomatic counsel earned respect.');
    setMessages((prev) => [
      ...prev,
      { role: 'system', text: `Your counsel impresses ${npc.name}: +8 Influence, +5 Diplomacy, +6 Reputation.`, timestamp: Date.now() },
    ]);
  };

  const quickSpar = () => {
    onApplyEffects({ might: 10, influence: 4, gold: 80, battleDone: true }, 'Martial drill completed (+10 Might).');
    setMessages((prev) => [
      ...prev,
      { role: 'system', text: `Combat drill victorious: +10 Might, +80 Gold, +4 Influence.`, timestamp: Date.now() },
    ]);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/70 p-3 sm:p-6">
      <div className="w-full max-w-2xl bg-[#0f131a] border border-white/15 rounded-xl overflow-hidden shadow-2xl flex flex-col max-h-[86vh]">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold text-[#f2ece1] truncate">{npc.name}</h3>
            <div className="text-xs text-neutral-400 flex items-center gap-2 mt-0.5 truncate">
              <span style={{ color: kingdom.accentHex }}>{npc.role}</span>
              <span aria-hidden="true">·</span>
              <span>{npc.settlementName}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{npc.mood}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">Loyalty {npc.loyalty}%</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close conversation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* RPG Action Strip (Merchant / Noble / Military paths) */}
        <div className="px-5 py-2.5 bg-[#141923] border-b border-white/10 flex flex-wrap items-center gap-2">
          <button
            onClick={quickTrade}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-amber-500/35 text-amber-200 hover:bg-amber-500/15 transition-colors whitespace-nowrap"
          >
            Broker Trade Deal
          </button>
          <button
            onClick={quickCounsel}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-indigo-400/35 text-indigo-200 hover:bg-indigo-400/15 transition-colors whitespace-nowrap"
          >
            Offer Diplomatic Counsel
          </button>
          <button
            onClick={quickSpar}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-rose-400/35 text-rose-200 hover:bg-rose-400/15 transition-colors whitespace-nowrap"
          >
            Conduct Martial Drill
          </button>
        </div>

        {/* Conversation Log */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 min-h-[220px]">
          {messages.map((m, idx) => (
            <div
              key={`${m.timestamp}_${idx}`}
              className={`flex ${m.role === 'player' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] px-3.5 py-2.5 rounded-lg text-sm leading-relaxed ${
                  m.role === 'player'
                    ? 'bg-[#d9a94e] text-[#111216] font-medium'
                    : m.role === 'system'
                    ? 'bg-emerald-500/10 border border-emerald-400/25 text-emerald-200 text-xs'
                    : 'bg-[#171d27] border border-white/10 text-[#ece9e2]'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && <div className="text-xs text-neutral-400">{npc.name} is considering your words…</div>}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Suggested English Replies */}
        {suggested.length > 0 && (
          <div className="px-5 pb-2 flex flex-wrap gap-2">
            {suggested.map((s) => (
              <button
                key={s}
                onClick={() => void sendMessage(s)}
                disabled={loading}
                className="text-left px-2.5 py-1.5 text-xs text-neutral-300 bg-white/5 hover:bg-white/10 border border-white/10 rounded-md transition-colors disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="px-5 py-3.5 border-t border-white/10 bg-[#0b0e14] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Speak to ${npc.name} in English…`}
            className="flex-1 px-3.5 py-2 bg-[#161b24] border border-white/15 rounded-lg text-sm text-white focus:outline-none focus:border-[#d9a94e]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2 bg-[#d9a94e] hover:bg-[#e6bc6a] disabled:opacity-50 text-[#111216] font-semibold text-sm rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
