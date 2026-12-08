import React from 'react';

interface IconProps {
  name: string;
  className?: string;
}

export function Icon({ name, className = 'text-title-md' }: IconProps) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}
