import React, { useId } from 'react';

/**
 * FREIGHTWISE brand mark — a laden vessel riding a wave.
 * Redrawn as a clean vector from the supplied logo, so it stays razor-sharp
 * at every size (sidebar, footer, favicon, print) and on any resolution.
 * `size` is the rendered height in px; width follows the artwork's aspect.
 */
export default function FreightwiseLogo({ size = 40, className = '' }) {
  const id = `fw${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const width = Math.round((size * 470) / 530);
  return (
    <svg
      width={width}
      height={size}
      viewBox="180 195 470 530"
      role="img"
      aria-label="FREIGHTWISE logo"
      className={className}
    >
      <defs>
        <linearGradient id={`${id}-hull`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#16367a" />
          <stop offset="1" stopColor="#0a2150" />
        </linearGradient>
        <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3b9bf0" />
          <stop offset=".5" stopColor="#66b6f7" />
          <stop offset="1" stopColor="#3b9bf0" />
        </linearGradient>
      </defs>
      <g fill={`url(#${id}-hull)`}>
    <rect x="403" y="205" width="22" height="80" rx="5"/>
    <rect x="378" y="224" width="72" height="26" rx="6"/>
    <path fillRule="evenodd" d="M318 275H505Q515 275 515 285V350Q410 358 308 404V285Q308 275 318 275Z M344 314H482Q490 314 490 322V336Q490 344 482 344H344Q336 344 336 336V322Q336 314 344 314Z"/>
    <path d="M258 432V372Q258 356 274 356Q290 356 290 372V420Z"/>
    <path d="M200 490Q198 468 224 457L276 436Q400 372 520 362Q585 358 620 392Q648 418 638 444L560 604Q500 616 440 598Q402 586 374 612Q332 594 300 602Q272 608 256 606Z"/>
      </g>
      <path transform="translate(0 -14)" fill={`url(#${id}-sea)`} d="M192 664C215 640 250 628 290 636C340 646 365 668 405 668C450 668 480 636 540 630C585 626 620 646 640 662C626 676 590 680 548 684C498 688 470 706 420 710C370 714 340 692 290 690C250 688 215 682 192 664Z"/>
    </svg>
  );
}
