import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export default function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={() => void install()}
        className={
          compact
            ? 'px-3 py-2 rounded-lg text-xs font-medium text-[#f2ca63] hover:text-white hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors'
            : 'px-5 py-3 bg-black/55 hover:bg-black/75 border border-[#d9a94e]/55 text-[#f2ece1] font-medium text-sm rounded-lg flex items-center gap-2 whitespace-nowrap transition-colors'
        }
      >
        <Download className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4 text-[#f2ca63]'} />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'px-3 py-2 rounded-lg text-xs font-medium text-neutral-200 hover:text-white hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors'
              : 'px-5 py-3 bg-black/55 hover:bg-black/75 border border-white/25 text-[#f2ece1] font-medium text-sm rounded-lg flex items-center gap-2 whitespace-nowrap transition-colors'
          }
        >
          <Download className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          Install on Phone
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-xl bg-[#11161f] border border-white/15 p-6 shadow-2xl">
              <h3 className="font-display text-lg font-semibold text-[#f2ece1]">Add to Home Screen</h3>
              <p className="mt-2 text-sm text-neutral-300 leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full py-2 rounded-lg bg-[#d9a94e] text-[#111216] text-sm font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
