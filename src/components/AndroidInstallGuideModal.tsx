import { useEffect, useState } from 'react';
import { Check, Copy, Download, RefreshCw, Smartphone, Wifi, WifiOff, X } from 'lucide-react';
import {
  DEFAULT_LIVE_SERVER_URL,
  apiUrl,
  getEffectiveServerDisplayUrl,
  getServerUrlOverride,
  isNativeApp,
  normalizeServerUrl,
  resetServerUrlOverride,
  setServerUrlOverride,
} from '../game/serverConfig';
import { usePWAInstall } from '../hooks/usePWAInstall';

type GuideTab = 'apk' | 'browser' | 'server';

interface AndroidInstallGuideModalProps {
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export default function AndroidInstallGuideModal({ onClose, onToast }: AndroidInstallGuideModalProps) {
  const [tab, setTab] = useState<GuideTab>('apk');
  const [serverDraft, setServerDraft] = useState<string>(
    getServerUrlOverride() ?? DEFAULT_LIVE_SERVER_URL
  );
  const [activeDisplayUrl, setActiveDisplayUrl] = useState<string>(getEffectiveServerDisplayUrl());
  const [hasOverride, setHasOverride] = useState<boolean>(Boolean(getServerUrlOverride()));
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [healthState, setHealthState] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle');
  const [healthMessage, setHealthMessage] = useState<string>('');
  const [urlError, setUrlError] = useState<string | null>(null);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const runningNative = isNativeApp();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copyText = async (value: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onToast?.(`${label} copied.`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      onToast?.('Could not copy automatically. Please copy manually.');
    }
  };

  const testConnection = async (targetBase?: string) => {
    setHealthState('checking');
    setHealthMessage('Checking server health…');
    try {
      const endpoint = targetBase ? `${targetBase}/api/health` : apiUrl('/api/health');
      const res = await fetch(endpoint, { method: 'GET' });
      const data = await res.json();
      if (res.ok && data?.ok) {
        const roomCount = Number(data.rooms ?? 0);
        setHealthState('ok');
        setHealthMessage(`Connected · ${roomCount} active co-op ${roomCount === 1 ? 'room' : 'rooms'}`);
      } else {
        setHealthState('error');
        setHealthMessage('Server responded without a healthy status.');
      }
    } catch {
      setHealthState('error');
      setHealthMessage('Could not reach the server URL. Confirm it is published and uses HTTPS.');
    }
  };

  const handleSaveServerUrl = () => {
    const normalized = normalizeServerUrl(serverDraft);
    if (!normalized) {
      setUrlError('Enter a valid https:// or http:// server URL.');
      return;
    }
    setUrlError(null);
    setServerUrlOverride(normalized);
    setServerDraft(normalized);
    setActiveDisplayUrl(normalized);
    setHasOverride(true);
    onToast?.('Live server URL updated.');
    void testConnection(normalized);
  };

  const handleResetServerUrl = () => {
    resetServerUrlOverride();
    setUrlError(null);
    setHasOverride(false);
    setServerDraft(DEFAULT_LIVE_SERVER_URL);
    const nextUrl = getEffectiveServerDisplayUrl();
    setActiveDisplayUrl(nextUrl);
    onToast?.('Server URL reset to default.');
    setHealthState('idle');
    setHealthMessage('');
  };

  const releaseUrlPattern = 'https://github.com/YOUR-USERNAME/YOUR-REPO/releases/latest/download/Aurelia-Four-Crowns.apk';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-guide-title"
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#0f131a] border border-white/15 rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 id="android-guide-title" className="font-display text-lg sm:text-xl font-semibold text-[#f2ece1] truncate">
              Android App & APK Guide
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5 truncate">
              {runningNative
                ? 'Running inside Android App · Live server enabled'
                : 'Build a downloadable APK via GitHub Actions or install from browser'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close Android guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-5 sm:px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#161b24]">
            <button
              type="button"
              onClick={() => setTab('apk')}
              className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'apk'
                  ? 'bg-[#d9a94e] text-[#111216] font-semibold'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              Direct APK Link
            </button>
            <button
              type="button"
              onClick={() => setTab('browser')}
              className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'browser'
                  ? 'bg-[#d9a94e] text-[#111216] font-semibold'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              Browser Install
            </button>
            <button
              type="button"
              onClick={() => setTab('server')}
              className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'server'
                  ? 'bg-[#d9a94e] text-[#111216] font-semibold'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              Server Link
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {tab === 'apk' && (
            <div className="space-y-5">
              <p className="text-sm text-neutral-300 leading-relaxed">
                This repository includes an automatic <strong className="text-[#f2ece1]">GitHub Actions</strong> workflow that builds a real Android <span className="font-mono-num text-[#f2ca63]">.apk</span> file and publishes a direct browser download link on GitHub Releases.
              </p>

              <div className="divide-y divide-white/10">
                <div className="py-3.5 first:pt-0">
                  <div className="text-sm font-semibold text-[#f2ece1]">01. Push this game to GitHub</div>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    Connect and push the project to your GitHub account using the <strong className="text-neutral-200">GitHub</strong> button in AI Studio.
                  </p>
                </div>

                <div className="py-3.5">
                  <div className="text-sm font-semibold text-[#f2ece1]">02. Wait for automatic APK build</div>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    Open your repo’s <strong className="text-neutral-200">Actions</strong> tab. The <strong className="text-neutral-200">Build Android APK</strong> workflow runs automatically on every push to <span className="font-mono-num text-neutral-300">main</span> and packages your game with Java 21, Capacitor, and Gradle.
                  </p>
                </div>

                <div className="py-3.5">
                  <div className="text-sm font-semibold text-[#f2ece1]">03. Share the direct APK download link</div>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    Once finished, open your repo’s <strong className="text-neutral-200">Releases</strong> section. Share the direct link to <span className="font-mono-num text-[#f2ca63]">Aurelia-Four-Crowns.apk</span> — tapping it on Android downloads and installs like a normal APK.
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <code className="flex-1 min-w-0 truncate px-3 py-2 rounded-lg bg-[#161b24] text-[11px] font-mono-num text-neutral-300">
                      {releaseUrlPattern}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copyText(releaseUrlPattern, 'release', 'Release URL pattern')}
                      className="min-w-[44px] min-h-[40px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      {copiedKey === 'release' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy
                    </button>
                  </div>
                </div>

                <div className="py-3.5 last:pb-0">
                  <div className="text-sm font-semibold text-[#f2ece1]">04. Install on Android phone</div>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    Open the downloaded APK from your browser downloads, tap <strong className="text-neutral-200">Install</strong>, and allow <strong className="text-neutral-200">Install unknown apps</strong> for Chrome if prompted. Co-op and NPC chat automatically connect to your live server.
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'browser' && (
            <div className="space-y-5">
              <p className="text-sm text-neutral-300 leading-relaxed">
                Want to play fullscreen on your phone immediately without building an APK? Install the game right from your browser.
              </p>

              {isInstalled ? (
                <div className="py-3 px-4 rounded-xl bg-emerald-500/10 text-emerald-200 text-sm flex items-center gap-2.5">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>This game is already installed as an app on this device.</span>
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="w-full min-h-[48px] px-5 rounded-xl bg-[#d9a94e] hover:bg-[#e6bc6a] text-[#111216] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Install App Now
                </button>
              ) : (
                <div className="py-3 px-4 rounded-xl bg-[#161b24] text-xs text-neutral-300 flex items-center gap-2.5">
                  <Smartphone className="w-4 h-4 text-[#f2ca63] shrink-0" />
                  <span>
                    {isIOS
                      ? 'On iPhone/iPad Safari, tap Share below and choose Add to Home Screen.'
                      : 'Open the published game link in Chrome on Android to enable one-tap installation.'}
                  </span>
                </div>
              )}

              <div className="divide-y divide-white/10">
                <div className="py-3.5 first:pt-0">
                  <div className="text-sm font-semibold text-[#f2ece1]">Android (Chrome)</div>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    Open the published link in Chrome → tap the three-dot menu → select <strong className="text-neutral-200">Install app</strong> or <strong className="text-neutral-200">Add to Home screen</strong>.
                  </p>
                </div>
                <div className="py-3.5 last:pb-0">
                  <div className="text-sm font-semibold text-[#f2ece1]">iPhone & iPad (Safari)</div>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    Open the published link in Safari → tap the <strong className="text-neutral-200">Share</strong> icon → scroll down and tap <strong className="text-neutral-200">Add to Home Screen</strong>.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <code className="flex-1 min-w-0 truncate px-3 py-2 rounded-lg bg-[#161b24] text-[11px] font-mono-num text-neutral-300">
                  {DEFAULT_LIVE_SERVER_URL}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText(DEFAULT_LIVE_SERVER_URL, 'default-url', 'Live game link')}
                  className="min-w-[44px] min-h-[40px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  {copiedKey === 'default-url' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Link
                </button>
              </div>
            </div>
          )}

          {tab === 'server' && (
            <div className="space-y-5">
              <div className="text-xs text-neutral-400 leading-relaxed">
                Active connection: <span className="font-mono-num text-[#f2ece1] break-all">{activeDisplayUrl}</span>
                <span aria-hidden="true"> · </span>
                <span>{hasOverride ? 'Custom override' : runningNative ? 'Live APK default' : 'Same-origin web'}</span>
              </div>

              <div className="space-y-2">
                <label htmlFor="live-server-url" className="block text-xs font-medium text-neutral-300">
                  Published Live Server URL (used by APK for Co-op & NPC Chat)
                </label>
                <input
                  id="live-server-url"
                  type="url"
                  value={serverDraft}
                  onChange={(e) => {
                    setServerDraft(e.target.value);
                    if (urlError) setUrlError(null);
                  }}
                  placeholder="https://your-published-app.run.app"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg bg-[#161b24] border border-white/15 text-sm font-mono-num text-white focus:outline-none focus:border-[#d9a94e]"
                />
                {urlError && <p className="text-xs text-rose-300">{urlError}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSaveServerUrl}
                  className="min-h-[44px] px-5 rounded-lg bg-[#d9a94e] hover:bg-[#e6bc6a] text-[#111216] text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  Save Server URL
                </button>
                <button
                  type="button"
                  onClick={() => void testConnection()}
                  disabled={healthState === 'checking'}
                  className="min-h-[44px] px-4 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${healthState === 'checking' ? 'animate-spin' : ''}`} />
                  Test Connection
                </button>
                {hasOverride && (
                  <button
                    type="button"
                    onClick={handleResetServerUrl}
                    className="min-h-[44px] px-4 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 text-xs font-medium whitespace-nowrap transition-colors"
                  >
                    Reset Default
                  </button>
                )}
              </div>

              {healthState !== 'idle' && (
                <div
                  className={`px-4 py-3 rounded-xl text-xs flex items-center gap-2.5 ${
                    healthState === 'ok'
                      ? 'bg-emerald-500/10 text-emerald-200'
                      : healthState === 'error'
                      ? 'bg-amber-500/10 text-amber-200'
                      : 'bg-[#161b24] text-neutral-300'
                  }`}
                >
                  {healthState === 'ok' ? (
                    <Wifi className="w-4 h-4 shrink-0" />
                  ) : healthState === 'error' ? (
                    <WifiOff className="w-4 h-4 shrink-0" />
                  ) : (
                    <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
                  )}
                  <span>{healthMessage}</span>
                </div>
              )}

              <p className="text-xs text-neutral-400 leading-relaxed pt-1 border-t border-white/10">
                To bake a different published URL directly into future APK builds, set a repository variable named <span className="font-mono-num text-neutral-200">VITE_SERVER_URL</span> under GitHub → Settings → Secrets and variables → Actions → Variables.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-white/10 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 rounded-lg bg-white/10 hover:bg-white/15 text-sm font-medium text-[#f2ece1] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
