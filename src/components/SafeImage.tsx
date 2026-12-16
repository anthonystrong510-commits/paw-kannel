import { useState } from 'react';
import { isSafeImageUrl } from '../utils/whatsapp';

interface SafeImageProps {
  src: string;
  alt: string;
  titleFallback: string;
  className?: string;
}

export function SafeImage({ src, alt, titleFallback, className = '' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = isSafeImageUrl(src);

  if (!validSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#f2efe8] via-[#eae5da] to-[#dfd8c8] text-[#4c554f] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="mb-2 opacity-70"
          aria-hidden="true"
        >
          <circle cx="11" cy="4" r="2" />
          <circle cx="18" cy="8" r="2" />
          <circle cx="4" cy="8" r="2" />
          <path d="M12 12c-3.5 0-6 2.8-6 5.5 0 1.4 1.1 2.5 2.5 2.5h7c1.4 0 2.5-1.1 2.5-2.5C18 14.8 15.5 12 12 12Z" />
        </svg>
        <span className="text-sm font-medium text-[#2c342f] truncate max-w-full">
          {titleFallback}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
