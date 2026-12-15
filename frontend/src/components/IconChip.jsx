import React from 'react';

/**
 * Small coloured icon medallion used for card/section headers so every page
 * shares the same visual language. `tone` picks the tint.
 */
export const TONES = {
  blue: { bg: '#e4eeff', fg: '#2563eb', ring: '#cfe0ff' },
  sky: { bg: '#def3fd', fg: '#0284c7', ring: '#c4e8f8' },
  teal: { bg: '#d8f5ec', fg: '#0d9373', ring: '#b8ebdb' },
  amber: { bg: '#fff0d4', fg: '#d97706', ring: '#fbdca4' },
  violet: { bg: '#eee8ff', fg: '#7c3aed', ring: '#ddd0fb' },
  rose: { bg: '#ffe4ea', fg: '#e11d48', ring: '#fccad6' },
  navy: { bg: '#e3eaf7', fg: '#12306b', ring: '#cdd9ee' },
};

const SIZES = {
  sm: { box: 'w-7 h-7 rounded-lg', icon: 14 },
  md: { box: 'w-9 h-9 rounded-xl', icon: 17 },
  lg: { box: 'w-11 h-11 rounded-full', icon: 21 },
};

export default function IconChip({ icon: Icon, tone = 'blue', size = 'md', className = '' }) {
  const t = TONES[tone] || TONES.blue;
  const s = SIZES[size] || SIZES.md;
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 border ${s.box} ${className}`}
      style={{ background: t.bg, color: t.fg, borderColor: t.ring }}
    >
      <Icon size={s.icon} strokeWidth={1.9} />
    </span>
  );
}
