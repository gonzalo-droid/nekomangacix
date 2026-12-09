'use client';

import Image from 'next/image';
import { useState } from 'react';
import { cloudinaryLoader, getCloudinaryUrl } from '@/lib/cloudinary';

interface Props {
  src?: string;
  alt: string;
  fit?: 'cover' | 'contain';
  aspect?: '2/3' | 'square';
  sizes?: string;
  priority?: boolean;
  className?: string;
  hoverScale?: boolean;
  /** Reserva el espacio sin pedir la imagen todavía (ver ProductCarousel). */
  defer?: boolean;
}

export default function ProductImage({
  src,
  alt,
  fit = 'cover',
  aspect = '2/3',
  sizes = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw',
  priority = false,
  className = '',
  hoverScale = true,
  defer = false,
}: Props) {
  const [error, setError] = useState(false);
  const resolvedSrc = src ? getCloudinaryUrl(src) : '';
  const hasImage = Boolean(resolvedSrc) && !error;

  const aspectClass = aspect === '2/3' ? 'aspect-[2/3]' : 'aspect-square';
  const fitClass = fit === 'cover' ? 'object-cover' : 'object-contain p-3';

  return (
    <div
      className={`relative w-full ${aspectClass} bg-gradient-to-br from-[#e8eef4] to-[#d1dce8] dark:from-gray-800 dark:to-gray-700 overflow-hidden ${className}`}
    >
      {defer ? null : hasImage ? (
        <Image
          src={resolvedSrc}
          alt={alt}
          fill
          loader={cloudinaryLoader}
          sizes={sizes}
          priority={priority}
          // `priority` precarga pero no marca la <img> como alta prioridad.
          fetchPriority={priority ? 'high' : undefined}
          className={`${fitClass} ${hoverScale ? 'transition-transform duration-500 group-hover:scale-[1.04]' : ''}`}
          onError={() => setError(true)}
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
          <div className="text-5xl mb-1.5 opacity-70">📚</div>
          <p className="text-gray-500 dark:text-gray-400 text-xs line-clamp-2 font-medium px-1">
            {alt}
          </p>
        </div>
      )}
    </div>
  );
}
