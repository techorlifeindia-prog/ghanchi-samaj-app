// [GSA-COM-F-CM-02: Global Samaj Heritage Emblem Component]
import React from 'react';
import { APP_ASSETS } from '../../constants/assets';

export interface SamajEmblemProps {
  variant?: 'ghani' | 'flag';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  hasBorder?: boolean;
  alt?: string;
}

const sizeClasses: Record<NonNullable<SamajEmblemProps['size']>, { container: string; img: string }> = {
  xs: { container: 'w-6 h-6 rounded-lg', img: 'w-full h-full rounded-md' },
  sm: { container: 'w-8 h-8 rounded-xl', img: 'w-full h-full rounded-lg' },
  md: { container: 'w-10 h-10 rounded-2xl', img: 'w-full h-full rounded-xl' },
  lg: { container: 'w-14 h-14 rounded-2xl', img: 'w-full h-full rounded-xl' },
  xl: { container: 'w-20 h-20 rounded-3xl', img: 'w-full h-full rounded-2xl' },
  '2xl': { container: 'w-28 h-28 sm:w-32 sm:h-32 rounded-3xl', img: 'w-full h-full rounded-2xl' },
};

export const SamajEmblem: React.FC<SamajEmblemProps> = ({
  variant = 'ghani',
  size = 'md',
  className = '',
  hasBorder = true,
  alt = 'श्री घाँची समाज',
}) => {
  const currentSize = sizeClasses[size];
  const imgSrc = variant === 'ghani' ? APP_ASSETS.GHANI_HERITAGE : APP_ASSETS.SAMAJ_FLAG_EMBLEM;

  return (
    <div
      className={`relative shrink-0 overflow-hidden flex items-center justify-center ${currentSize.container} ${
        hasBorder ? 'bg-amber-50 p-0.5 border border-amber-300/90 shadow-xs' : ''
      } ${className}`}
    >
      <img
        src={imgSrc}
        alt={alt}
        className={`${currentSize.img} object-cover`}
        loading="eager"
      />
    </div>
  );
};
