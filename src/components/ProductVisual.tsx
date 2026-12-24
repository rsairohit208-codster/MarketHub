import { useState } from 'react';
import { Package } from 'lucide-react';

interface ProductVisualProps {
  src: string;
  alt: string;
  category: string;
  accentTone?: string;
  className?: string;
}

const TONE_CLASSES: Record<string, { bg: string; fg: string; ring: string }> = {
  emerald: { bg: 'bg-emerald-50', fg: 'text-emerald-900', ring: 'border-emerald-200' },
  indigo: { bg: 'bg-indigo-50', fg: 'text-indigo-900', ring: 'border-indigo-200' },
  amber: { bg: 'bg-amber-50', fg: 'text-amber-900', ring: 'border-amber-200' },
  sky: { bg: 'bg-sky-50', fg: 'text-sky-900', ring: 'border-sky-200' },
  slate: { bg: 'bg-slate-100', fg: 'text-slate-900', ring: 'border-slate-200' },
  stone: { bg: 'bg-stone-100', fg: 'text-stone-900', ring: 'border-stone-200' },
};

export function ProductVisual({ src, alt, category, accentTone = 'slate', className = '' }: ProductVisualProps) {
  const [failed, setFailed] = useState(false);
  const tone = TONE_CLASSES[accentTone] || TONE_CLASSES.slate;

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-6 text-center select-none ${tone.bg} ${tone.fg} ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className={`w-12 h-12 rounded-xl border ${tone.ring} bg-white/80 flex items-center justify-center mb-3`}>
          <Package className="w-5 h-5 opacity-80" strokeWidth={1.6} />
        </div>
        <p className="text-xs font-medium tracking-wide opacity-70 mb-1">{category}</p>
        <p className="font-display text-sm font-semibold leading-snug max-w-[200px] line-clamp-2">{alt}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
