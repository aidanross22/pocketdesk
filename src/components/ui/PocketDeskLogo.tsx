import React from 'react';
import Image from 'next/image';

interface PocketDeskLogoProps {
  size?: number;
  className?: string;
}

export function PocketDeskLogo({
  size = 28,
  className = '',
}: PocketDeskLogoProps) {
  return (
    <Image
      src="/pocketdesk-logo.png"
      alt="Pocket Desk"
      width={size}
      height={size}
      priority
      className={`object-contain shrink-0 ${className}`}
    />
  );
}

interface PocketDeskWordmarkProps {
  className?: string;
}

export function PocketDeskWordmark({ className = '' }: PocketDeskWordmarkProps) {
  return (
    <span className={`font-display font-bold tracking-tight ${className}`}>
      <span className="text-[#F8FAFC]">Pocket</span>{' '}
      <span className="text-[#38BDF8]">Desk</span>
    </span>
  );
}
