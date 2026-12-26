import { useState } from 'react';
import { Download, Image as ImageIcon, X } from 'lucide-react';
import { CharacterAppearance, Kingdom } from '../game/types';
import { apiUrl } from '../game/serverConfig';

const IMAGE_SIZES = ['1K', '2K', '4K'] as const;
const ASPECT_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'] as const;

interface ArtStudioModalProps {
  appearance: CharacterAppearance;
  kingdom: Kingdom;
  onClose: () => void;
}

export default function ArtStudioModal({ appearance, kingdom, onClose }: ArtStudioModalProps) {
  const [prompt, setPrompt] = useState(
    `Photorealistic Unreal Engine 5 cinematic portrait of ${appearance.name}, a medieval ${appearance.outfitPreset} from ${kingdom.name}, wearing ${appearance.cloakColor} cloak, standing before ${kingdom.capitalName}, dramatic golden hour lighting.`
  );
  const [imageSize, setImageSize] = useState<(typeof IMAGE_SIZES)[number]>('1K');
  const [aspectRatio, setAspectRatio] = useState<(typeof ASPECT_RATIOS)[number]>('16:9');
  const [loading, setLoading] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(apiUrl('/api/images/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, imageSize, aspectRatio }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not generate artwork.');
      } else if (data.imageUrl) {
        setResultUrl(data.imageUrl);
      }
    } catch {
      setErrorMsg('Network error reaching the art generation endpoint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#0e1219] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#f2ece1]">Realm Art & Portrait Studio</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Render custom character portraits, royal banners, or kingdom vistas (gemini-nano-banana-3)
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10" aria-label="Close art studio">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-2">Prompt</label>
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full p-3 bg-[#151a23] border border-white/15 rounded-lg text-sm text-white focus:outline-none focus:border-[#d9a94e] resize-none"
              />
            </div>

            <div>
              <div className="text-xs font-medium text-neutral-300 mb-2">Image Resolution</div>
              <div className="grid grid-cols-3 gap-2">
                {IMAGE_SIZES.map((sz) => (
                  <button
                    key={sz}
                    onClick={() => setImageSize(sz)}
                    className={`py-2 text-xs font-semibold font-mono-num rounded-lg border transition-colors ${
                      imageSize === sz
                        ? 'bg-[#d9a94e] border-[#d9a94e] text-[#111216]'
                        : 'bg-[#141922] border-white/10 text-neutral-300 hover:border-white/25'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-neutral-300 mb-2">Aspect Ratio</div>
              <div className="grid grid-cols-4 gap-2">
                {ASPECT_RATIOS.map((ar) => (
                  <button
                    key={ar}
                    onClick={() => setAspectRatio(ar)}
                    className={`py-1.5 text-xs font-medium font-mono-num rounded-md border transition-colors ${
                      aspectRatio === ar
                        ? 'bg-[#d9a94e]/20 border-[#d9a94e] text-[#f3d189]'
                        : 'bg-[#141922] border-white/10 text-neutral-300 hover:border-white/25'
                    }`}
                  >
                    {ar}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => void handleGenerate()}
              disabled={loading || !prompt.trim()}
              className="w-full py-2.5 bg-[#d9a94e] hover:bg-[#e5ba65] disabled:opacity-50 text-[#111216] font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <ImageIcon className="w-4 h-4" />
              {loading ? `Rendering ${imageSize} (${aspectRatio})…` : 'Generate Artwork'}
            </button>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 leading-relaxed">
                {errorMsg}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex-1 min-h-[300px] rounded-xl border border-white/10 bg-[#090c11] flex items-center justify-center overflow-hidden relative">
              {resultUrl ? (
                <img src={resultUrl} alt="Generated realm artwork" className="w-full h-full object-contain" />
              ) : (
                <div className="text-center p-8 max-w-sm">
                  <ImageIcon className="w-9 h-9 text-neutral-600 mx-auto mb-3" />
                  <p className="text-sm text-neutral-400">
                    Choose a resolution (1K, 2K, 4K) and aspect ratio (1:1 through 21:9) to render custom art for your campaign.
                  </p>
                </div>
              )}
            </div>
            {resultUrl && (
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span className="font-mono-num">
                  {imageSize} · {aspectRatio}
                </span>
                <a
                  href={resultUrl}
                  download={`aurelia_${imageSize}_${aspectRatio.replace(':', 'x')}.png`}
                  className="inline-flex items-center gap-1.5 text-[#f2ca63] hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PNG
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
