import { useState } from 'react';
import { Copy, Crown, Send, Users, X } from 'lucide-react';
import {
  HiddenQuest,
  KingdomId,
  MultiplayerChatMsg,
  PlayerStats,
  RankId,
  RemotePlayerState,
  Settlement,
  StoryChapter,
  StoryChoice,
} from '../game/types';
import { HIDDEN_QUESTS, KINGDOMS, RANK_INFO, SETTLEMENTS, STORY_CHAPTERS } from '../game/worldData';

interface ChroniclePanelModalProps {
  initialTab?: 'story' | 'rank' | 'secrets' | 'multiplayer';
  stats: PlayerStats;
  rankId: RankId;
  storyChapterIndex: number;
  storyHistory: Array<{ chapterId: string; choiceId: string; title: string; choiceLabel: string }>;
  discoveredQuestIds: string[];
  completedQuestIds: string[];
  roomCode: string | null;
  mpStatus: 'disconnected' | 'connecting' | 'connected';
  remotePlayers: RemotePlayerState[];
  mpMessages: MultiplayerChatMsg[];
  onSelectStoryChoice: (chapter: StoryChapter, choice: StoryChoice) => void;
  onClaimRank: (rank: RankId) => void;
  onFastTravelQuest: (q: HiddenQuest) => void;
  onAdjustCity: (cityId: string, taxDelta: number, garrisonDelta: number) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSendMpChat: (text: string) => void;
  onClose: () => void;
}

export default function ChroniclePanelModal({
  initialTab = 'story',
  stats,
  rankId,
  storyChapterIndex,
  storyHistory,
  discoveredQuestIds,
  completedQuestIds,
  roomCode,
  mpStatus,
  remotePlayers,
  mpMessages,
  onSelectStoryChoice,
  onClaimRank,
  onFastTravelQuest,
  onAdjustCity,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendMpChat,
  onClose,
}: ChroniclePanelModalProps) {
  const [tab, setTab] = useState<'story' | 'rank' | 'secrets' | 'multiplayer'>(initialTab);
  const [joinInput, setJoinInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);

  const currentChapter: StoryChapter | null =
    storyChapterIndex < STORY_CHAPTERS.length ? STORY_CHAPTERS[storyChapterIndex] : null;

  const canClaim = (target: RankId): boolean => {
    if (rankId === target) return false;
    switch (target) {
      case 'guild_trader':
        return stats.gold >= 400 && stats.tradesCompleted >= 1;
      case 'rich_merchant':
        return stats.gold >= 1200 && stats.tradesCompleted >= 2;
      case 'court_envoy':
        return stats.influence >= 20 && stats.diplomacy >= 10;
      case 'high_noble':
        return stats.influence >= 45 && stats.diplomacy >= 20;
      case 'vanguard_captain':
        return stats.might >= 20 && stats.battlesWon >= 1;
      case 'army_general':
        return stats.might >= 45 && stats.battlesWon >= 2;
      case 'city_lord':
        return stats.influence >= 60 && stats.gold >= 1000;
      case 'king':
        return stats.influence >= 85 && stats.might >= 60 && stats.gold >= 2000;
      default:
        return false;
    }
  };

  const controlledCity: Settlement | undefined = stats.controlledCityId
    ? SETTLEMENTS.find((s) => s.id === stats.controlledCityId)
    : undefined;

  const copyCode = () => {
    if (!roomCode) return;
    const shareUrl = `${window.location.origin}?room=${roomCode}`;
    void navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-[#0e1219] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-white/5 rounded-lg">
            {(
              [
                ['story', 'Story'],
                ['rank', 'Path & Rank'],
                ['secrets', 'Hidden Tasks'],
                ['multiplayer', 'Co-op'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  tab === id ? 'bg-[#d9a94e] text-[#111216]' : 'text-neutral-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10" aria-label="Close chronicle">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* ---- STORY CAMPAIGN ---- */}
          {tab === 'story' && (
            <div className="space-y-6">
              {currentChapter ? (
                <div className="rounded-xl overflow-hidden border border-white/10 bg-[#141923]">
                  <div className="relative h-44">
                    <img
                      src={KINGDOMS[currentChapter.kingdomId].imageUrl}
                      alt={KINGDOMS[currentChapter.kingdomId].name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#141923] via-black/45 to-transparent" />
                    <div className="absolute bottom-4 left-5 right-5">
                      <div className="text-xs text-[#f2ca63]">
                        Chapter {currentChapter.number} of {STORY_CHAPTERS.length} · {KINGDOMS[currentChapter.kingdomId].name}
                      </div>
                      <h3 className="font-display text-2xl font-semibold text-white mt-0.5">{currentChapter.title}</h3>
                    </div>
                  </div>
                  <div className="p-5 space-y-4">
                    <p className="text-sm text-neutral-200 leading-relaxed">{currentChapter.summary}</p>
                    <p className="text-sm text-amber-100/90 leading-relaxed">{currentChapter.scenePrompt}</p>
                    <div className="space-y-2.5 pt-2">
                      {currentChapter.choices.map((ch) => (
                        <button
                          key={ch.id}
                          onClick={() => onSelectStoryChoice(currentChapter, ch)}
                          className="w-full text-left px-4 py-3 rounded-lg bg-[#1a202c] hover:bg-[#222938] border border-white/10 hover:border-[#d9a94e] transition-colors"
                        >
                          <div className="text-sm font-medium text-white">{ch.label}</div>
                          <div className="text-xs text-neutral-400 mt-0.5">{ch.outcomeText}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 rounded-xl border border-[#d9a94e]/40 bg-[#181611] text-center space-y-2">
                  <Crown className="w-9 h-9 text-[#f2ca63] mx-auto" />
                  <h3 className="font-display text-2xl text-[#f2ece1]">Chronicle Complete</h3>
                  <p className="text-sm text-neutral-300 max-w-md mx-auto">
                    Your choices shaped the fate of all four kingdoms. Continue exploring open-world quests, ruling your seat, or playing co-op with friends.
                  </p>
                </div>
              )}

              {storyHistory.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="text-xs font-medium text-neutral-400">Your Past Decisions</div>
                  {storyHistory.map((h) => (
                    <div key={h.chapterId} className="text-xs text-neutral-300 flex items-start justify-between gap-4 py-2 border-b border-white/5">
                      <span className="font-medium text-white">{h.title}</span>
                      <span className="text-neutral-400 text-right">{h.choiceLabel}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ---- PATH & RANK ---- */}
          {tab === 'rank' && (
            <div className="space-y-6">
              <div className="p-5 rounded-xl bg-[#141923] border border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-neutral-400">Current Standing</div>
                  <h3 className="font-display text-2xl text-[#f2ece1] mt-0.5">{RANK_INFO[rankId].title}</h3>
                  <div className="text-xs text-neutral-300 mt-1">{RANK_INFO[rankId].perk}</div>
                </div>
                <div className="grid grid-cols-4 gap-5 text-right">
                  <div>
                    <div className="text-[11px] text-neutral-500">Gold</div>
                    <div className="font-mono-num text-sm text-[#f2ca63]">{stats.gold.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-neutral-500">Influence</div>
                    <div className="font-mono-num text-sm text-indigo-300">{stats.influence}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-neutral-500">Might</div>
                    <div className="font-mono-num text-sm text-rose-300">{stats.might}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-neutral-500">Diplomacy</div>
                    <div className="font-mono-num text-sm text-emerald-300">{stats.diplomacy}</div>
                  </div>
                </div>
              </div>

              {controlledCity && (
                <div className="p-4 rounded-xl bg-[#131d19] border border-emerald-500/30 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-emerald-300">City Lord Governance</div>
                    <div className="text-base font-semibold text-white">{controlledCity.name}</div>
                    <div className="text-xs text-neutral-300 mt-0.5 font-mono-num">
                      Population {controlledCity.population} · Tax {controlledCity.taxRate}% · Garrison {controlledCity.garrison}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onAdjustCity(controlledCity.id, -1, 0)}
                      className="px-2.5 py-1.5 text-xs rounded-md bg-white/10 hover:bg-white/15 text-white"
                    >
                      Lower Tax
                    </button>
                    <button
                      onClick={() => onAdjustCity(controlledCity.id, 1, 0)}
                      className="px-2.5 py-1.5 text-xs rounded-md bg-white/10 hover:bg-white/15 text-white"
                    >
                      Raise Tax
                    </button>
                    <button
                      onClick={() => onAdjustCity(controlledCity.id, 0, 25)}
                      className="px-2.5 py-1.5 text-xs rounded-md bg-emerald-600/30 border border-emerald-400/35 hover:bg-emerald-600/45 text-emerald-100"
                    >
                      Recruit +25
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(Object.keys(RANK_INFO) as RankId[])
                  .filter((r) => r !== 'freeman')
                  .map((r) => {
                    const info = RANK_INFO[r];
                    const current = rankId === r;
                    const eligible = canClaim(r);
                    return (
                      <div
                        key={r}
                        className={`p-4 rounded-lg border flex items-center justify-between gap-3 ${
                          current ? 'bg-[#1f1c13] border-[#d9a94e]' : 'bg-[#141923] border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white">{info.title}</div>
                          <div className="text-xs text-neutral-400 mt-0.5">{info.path} · {info.reqText}</div>
                        </div>
                        {current ? (
                          <span className="text-xs text-[#f2ca63] shrink-0">Active</span>
                        ) : eligible ? (
                          <button
                            onClick={() => onClaimRank(r)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#d9a94e] text-[#111216] hover:bg-[#e7bd68] shrink-0"
                          >
                            Claim
                          </button>
                        ) : (
                          <span className="text-xs text-neutral-500 shrink-0">Locked</span>
                        )}
                      </div>
                    );
                  })}
              </div>

              <div className="pt-3 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {(['sylvana', 'frostvale', 'valdoria', 'solkhar'] as KingdomId[]).map((kId) => (
                  <div key={kId} className="p-3 rounded-lg bg-[#141923] border border-white/10">
                    <div className="text-neutral-400 truncate">{KINGDOMS[kId].name}</div>
                    <div className="font-mono-num text-base text-white mt-0.5">{stats.reputation[kId]}/100</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ---- HIDDEN TASKS ---- */}
          {tab === 'secrets' && (
            <div className="space-y-3">
              <p className="text-xs text-neutral-400 mb-4">
                Eight hidden relics and secret intrigues lie scattered across the four kingdoms. Walk near a glowing golden relic in the 3D world to uncover it.
              </p>
              {HIDDEN_QUESTS.map((q) => {
                const done = completedQuestIds.includes(q.id);
                const seen = discoveredQuestIds.includes(q.id);
                const k = KINGDOMS[q.kingdomId];
                return (
                  <div
                    key={q.id}
                    className={`p-4 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      done ? 'bg-[#131d19] border-emerald-500/30' : 'bg-[#141923] border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white">
                        <span>{q.title}</span>
                        <span className="text-xs font-normal" style={{ color: k.accentHex }}>
                          {k.capitalName}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                        {done ? q.loreReveal : seen ? q.description : q.hint}
                      </p>
                      <div className="text-[11px] text-neutral-500 mt-1.5 font-mono-num">
                        Reward: {q.rewardGold} Gold · +{q.rewardInfluence} Influence · +{q.rewardMight} Might
                      </div>
                    </div>
                    {done ? (
                      <span className="text-xs text-emerald-400 shrink-0">Discovered</span>
                    ) : (
                      <button
                        onClick={() => onFastTravelQuest(q)}
                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-white/15 text-neutral-200 hover:border-[#d9a94e] hover:text-[#f2ca63] whitespace-nowrap shrink-0"
                      >
                        Track Nearby
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ---- CO-OP MULTIPLAYER ---- */}
          {tab === 'multiplayer' && (
            <div className="space-y-5">
              {mpStatus !== 'connected' ? (
                <div className="p-6 rounded-xl bg-[#141923] border border-white/10 space-y-5">
                  <div className="flex items-start gap-3">
                    <Users className="w-6 h-6 text-[#d9a94e] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-display text-lg text-white">Co-op Multiplayer Realms</h3>
                      <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                        Host a live room and share the 6-character code with friends. Friends appear directly in your 3D world with their custom character, rank, and live chat.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={onCreateRoom}
                      className="px-5 py-2.5 bg-[#d9a94e] hover:bg-[#e7bd68] text-[#111216] font-semibold text-sm rounded-lg transition-colors"
                    >
                      Host New Room
                    </button>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (joinInput.trim()) onJoinRoom(joinInput.trim().toUpperCase());
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={8}
                        value={joinInput}
                        onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                        placeholder="Room code"
                        className="w-36 px-3 py-2 bg-[#0d1016] border border-white/15 rounded-lg text-sm font-mono-num uppercase text-white focus:outline-none focus:border-[#d9a94e]"
                      />
                      <button
                        type="submit"
                        disabled={!joinInput.trim()}
                        className="px-4 py-2 border border-white/20 hover:border-[#d9a94e] disabled:opacity-50 text-sm text-white rounded-lg transition-colors"
                      >
                        Join
                      </button>
                    </form>
                  </div>
                  {mpStatus === 'connecting' && <div className="text-xs text-amber-300">Connecting to multiplayer server…</div>}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  <div className="md:col-span-5 space-y-4">
                    <div className="p-4 rounded-xl bg-[#141923] border border-emerald-500/30 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-emerald-300">Connected Room</span>
                        <button onClick={onLeaveRoom} className="text-xs text-neutral-400 hover:text-rose-300">
                          Leave
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-2xl font-bold tracking-wider text-white">{roomCode}</span>
                        <button
                          onClick={copyCode}
                          className="px-2.5 py-1.5 text-xs rounded-md bg-white/10 hover:bg-white/15 text-neutral-200 flex items-center gap-1.5"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {copied ? 'Copied link' : 'Share link'}
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#141923] border border-white/10 space-y-2.5">
                      <div className="text-xs font-medium text-neutral-400">
                        Allies Online ({remotePlayers.length + 1})
                      </div>
                      <div className="text-xs text-white py-1.5 border-b border-white/5 flex justify-between">
                        <span>You</span>
                        <span className="text-[#f2ca63]">{RANK_INFO[rankId].title}</span>
                      </div>
                      {remotePlayers.length === 0 ? (
                        <div className="text-xs text-neutral-500 pt-1">
                          Waiting for friends to join code {roomCode}…
                        </div>
                      ) : (
                        remotePlayers.map((rp) => (
                          <div key={rp.id} className="text-xs text-neutral-200 py-1.5 border-b border-white/5 flex justify-between">
                            <span>{rp.name}</span>
                            <span className="text-emerald-300">{KINGDOMS[rp.kingdomId as KingdomId]?.capitalName ?? rp.kingdomId}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-7 flex flex-col rounded-xl bg-[#141923] border border-white/10 overflow-hidden min-h-[280px]">
                    <div className="px-4 py-2.5 border-b border-white/10 text-xs font-medium text-neutral-400">
                      Party Chat
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-2 max-h-[260px]">
                      {mpMessages.length === 0 ? (
                        <div className="text-xs text-neutral-500">Say hello to friends exploring Aurelia with you.</div>
                      ) : (
                        mpMessages.map((m) => (
                          <div key={m.id} className="text-xs leading-relaxed">
                            <span className="font-semibold text-[#f2ca63]">{m.senderName}: </span>
                            <span className="text-neutral-200">{m.text}</span>
                          </div>
                        ))
                      )}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (chatInput.trim()) {
                          onSendMpChat(chatInput.trim());
                          setChatInput('');
                        }
                      }}
                      className="p-3 border-t border-white/10 flex gap-2"
                    >
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Message party…"
                        className="flex-1 px-3 py-1.5 bg-[#0d1016] border border-white/15 rounded-lg text-xs text-white focus:outline-none focus:border-[#d9a94e]"
                      />
                      <button
                        type="submit"
                        disabled={!chatInput.trim()}
                        className="px-3 py-1.5 bg-[#d9a94e] text-[#111216] font-semibold text-xs rounded-lg disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
