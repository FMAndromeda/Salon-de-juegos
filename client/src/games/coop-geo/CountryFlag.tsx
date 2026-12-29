import flagSvgs from './flagSvgs.json';

const FLAGS = flagSvgs as Record<string, string>;

export function flagEmojiToIso2(emoji: string): string | null {
  const chars = Array.from(emoji.trim());
  if (chars.length < 2) return null;
  const c0 = chars[0]!.codePointAt(0);
  const c1 = chars[1]!.codePointAt(0);
  if (
    c0 === undefined ||
    c1 === undefined ||
    c0 < 0x1f1e6 ||
    c0 > 0x1f1ff ||
    c1 < 0x1f1e6 ||
    c1 > 0x1f1ff
  ) {
    return null;
  }
  return String.fromCharCode(c0 - 0x1f1e6 + 65, c1 - 0x1f1e6 + 65);
}

interface CountryFlagProps {
  iso2?: string | null;
  flagEmoji?: string | null;
  size?: 'xs' | 'sm' | 'lg';
  alt?: string;
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'lg', string> = {
  xs: 'w-5 h-[15px] rounded-[3px] shadow-sm ring-1 ring-black/15 dark:ring-white/20 inline-block align-middle shrink-0',
  sm: 'w-8 h-6 rounded shadow-sm ring-1 ring-black/15 dark:ring-white/20 shrink-0',
  lg: 'w-52 sm:w-64 aspect-[4/3] rounded-xl shadow-lg ring-1 ring-black/15 dark:ring-white/20 mx-auto',
};

export function CountryFlag({
  iso2,
  flagEmoji,
  size = 'lg',
  alt = 'Bandera',
  className = '',
}: CountryFlagProps) {
  const code = (iso2 ?? (flagEmoji ? flagEmojiToIso2(flagEmoji) : null))?.toUpperCase() ?? null;
  const svg = code ? FLAGS[code] : undefined;

  if (!svg) {
    if (!flagEmoji) return null;
    const textSize = size === 'lg' ? 'text-6xl leading-none' : size === 'sm' ? 'text-xl' : 'text-sm';
    return (
      <span className={`${textSize} inline-block ${className}`} role="img" aria-label={alt}>
        {flagEmoji}
      </span>
    );
  }

  const fitClass =
    code === 'NP'
      ? `object-contain bg-white/95 dark:bg-zinc-900/95 ${size === 'lg' ? 'p-1.5' : 'p-0.5'}`
      : 'object-cover';

  return (
    <img
      src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`}
      alt={alt}
      draggable={false}
      className={`${SIZE_CLASSES[size]} ${fitClass} ${className}`}
    />
  );
}
