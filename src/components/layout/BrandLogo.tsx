import { useState } from 'react';
import { LOCAL_LOGO_FALLBACK_URL, OFFICIAL_LOGO_URL } from '@/lib/constants';
import { cn } from '@/lib/utils';

export function BrandLogo({
  className,
  size = 'md',
}: {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [src, setSrc] = useState<string>(LOCAL_LOGO_FALLBACK_URL);
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';

  const handleError = () => {
    if (src === LOCAL_LOGO_FALLBACK_URL) {
      setSrc(OFFICIAL_LOGO_URL);
    } else {
      setFailed(true);
    }
  };

  if (failed) {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-lg bg-amber-500 font-extrabold text-navy-950 text-xs shrink-0',
          dims,
          className
        )}
        aria-label="Legendary One"
      >
        LO
      </div>
    );
  }

  return (
    <img
      src={src}
      alt="Legendary One logo"
      onError={handleError}
      className={cn('rounded-md object-contain bg-white/95 p-0.5 shrink-0', dims, className)}
    />
  );
}
