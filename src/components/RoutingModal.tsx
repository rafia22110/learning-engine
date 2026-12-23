import { ExternalLink, X } from 'lucide-react';
import type { AgeProfile, ResearchChannel } from '../types/research';
import { UI_COPY, type UiLocale } from '../lib/i18n';

export interface ActiveRoutePreview {
  channel: ResearchChannel;
  conceptTitle: string;
  side: 'A' | 'B';
}

interface RoutingModalProps {
  preview: ActiveRoutePreview | null;
  ageProfile: AgeProfile;
  uiLocale: UiLocale;
  onClose: () => void;
}

function getSafeHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'external-source';
  }
}

export function RoutingModal({ preview, ageProfile, uiLocale, onClose }: RoutingModalProps) {
  if (!preview) return null;

  const copy = UI_COPY[uiLocale];
  const { channel, conceptTitle, side } = preview;
  const isSky = side === 'A';
  const channelLabel = copy.channelTypeLabels[channel.type];
  const host = getSafeHostname(channel.url);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="route-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="liquid-glass rounded-3xl max-w-md w-full p-6 border border-white/15 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                isSky
                  ? 'bg-sky-500/20 border-sky-500/30 text-sky-400'
                  : 'bg-indigo-500/20 border-indigo-500/30 text-indigo-400'
              }`}
            >
              <ExternalLink className="w-5 h-5" />
            </div>
            <div>
              <span
                className={`text-[11px] font-semibold tracking-wider ${
                  isSky ? 'text-sky-400' : 'text-indigo-400'
                }`}
              >
                {copy.modalChannelHeader(channelLabel)}
              </span>
              <h3 id="route-modal-title" className="text-lg font-bold text-white">
                {channel.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.modalClose}
            className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed mb-5">
          {copy.modalBody(channelLabel, channel.desc)}
        </p>

        <div className="bg-slate-900/60 border border-white/5 rounded-xl p-3 mb-5 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">{copy.modalConceptLabel}</span>
            <span className="font-bold text-white truncate">{conceptTitle}</span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
            <span className="text-slate-400">{copy.modalAgeLabel}</span>
            <span className="font-medium text-emerald-300">{copy.ageOptions[ageProfile]}</span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
            <span className="text-slate-400">{copy.modalTargetLabel}</span>
            <span className="font-mono text-sky-300 truncate" dir="ltr">
              {host}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <a
            href={channel.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span>{copy.modalOpenExternal}</span>
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-4 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            {copy.modalClose}
          </button>
        </div>
      </div>
    </div>
  );
}
