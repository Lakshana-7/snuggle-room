import React from 'react';

export type PixelIconName =
  | 'cat'
  | 'sprout'
  | 'peach'
  | 'star'
  | 'mug'
  | 'cloud'
  | 'letter'
  | 'capsule'
  | 'pin'
  | 'clock'
  | 'window'
  | 'pencil'
  | 'music'
  | 'mixer'
  | 'rain'
  | 'bell'
  | 'sun'
  | 'sunset'
  | 'moon'
  | 'lock'
  | 'sparkle'
  | 'check'
  | 'camera'
  | 'laptop'
  | 'brush'
  | 'puzzle'
  | 'heart'
  | 'palette'
  | 'lamp';

interface PixelIconProps {
  name: PixelIconName;
  size?: number;
  className?: string;
}

const C = {
  ink: '#3D261C',
  cream: '#FBF5E6',
  creamShade: '#E7DAC1',
  peach: '#EFA98B',
  terra: '#CE785E',
  olive: '#7B8D58',
  oliveLight: '#97AA70',
  oliveDark: '#5E6F40',
  oak: '#B57F4F',
  gold: '#F7D774',
  sky: '#D9EEF2',
  slate: '#8CA8BE',
  cat: '#2E2220',
};

export const PixelIcon: React.FC<PixelIconProps> = ({ name, size = 16, className }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className ? `pixel-icon ${className}` : 'pixel-icon'}
      aria-hidden="true"
    >
      {renderIcon(name)}
    </svg>
  );
};

function renderIcon(name: PixelIconName): React.ReactNode {
  switch (name) {
    case 'cat':
      return (
        <>
          {/* Ears */}
          <rect x="2" y="2" width="3" height="3" fill={C.ink} />
          <rect x="11" y="2" width="3" height="3" fill={C.ink} />
          <rect x="3" y="3" width="1" height="2" fill={C.peach} />
          <rect x="12" y="3" width="1" height="2" fill={C.peach} />
          {/* Head */}
          <rect x="2" y="5" width="12" height="8" fill={C.ink} />
          <rect x="3" y="6" width="10" height="6" fill={C.cat} />
          <rect x="4" y="13" width="8" height="1" fill={C.ink} />
          {/* Eyes */}
          <rect x="4" y="8" width="2" height="2" fill={C.gold} />
          <rect x="10" y="8" width="2" height="2" fill={C.gold} />
          {/* Nose / whiskers */}
          <rect x="7" y="10" width="2" height="1" fill={C.peach} />
        </>
      );

    case 'sprout':
      return (
        <>
          {/* Leaves */}
          <rect x="3" y="3" width="4" height="3" fill={C.ink} />
          <rect x="9" y="2" width="4" height="3" fill={C.ink} />
          <rect x="4" y="4" width="2" height="1" fill={C.oliveLight} />
          <rect x="10" y="3" width="2" height="1" fill={C.olive} />
          {/* Stem */}
          <rect x="7" y="5" width="2" height="4" fill={C.oliveDark} />
          {/* Terracotta pot */}
          <rect x="4" y="9" width="8" height="2" fill={C.ink} />
          <rect x="5" y="9" width="6" height="1" fill={C.terra} />
          <rect x="5" y="11" width="6" height="4" fill={C.ink} />
          <rect x="6" y="11" width="4" height="3" fill={C.terra} />
        </>
      );

    case 'peach':
      return (
        <>
          {/* Leaf */}
          <rect x="8" y="2" width="4" height="2" fill={C.ink} />
          <rect x="9" y="2" width="2" height="1" fill={C.oliveLight} />
          <rect x="7" y="3" width="1" height="2" fill={C.ink} />
          {/* Fruit body */}
          <rect x="3" y="5" width="10" height="8" fill={C.ink} />
          <rect x="4" y="4" width="8" height="10" fill={C.ink} />
          <rect x="4" y="5" width="8" height="8" fill={C.peach} />
          <rect x="5" y="6" width="2" height="2" fill={C.cream} />
          <rect x="8" y="9" width="3" height="3" fill={C.terra} />
        </>
      );

    case 'star':
      return (
        <>
          <rect x="7" y="1" width="2" height="14" fill={C.ink} />
          <rect x="1" y="6" width="14" height="2" fill={C.ink} />
          <rect x="5" y="4" width="6" height="7" fill={C.ink} />
          <rect x="3" y="6" width="10" height="3" fill={C.ink} />
          <rect x="4" y="11" width="3" height="3" fill={C.ink} />
          <rect x="9" y="11" width="3" height="3" fill={C.ink} />
          {/* Fill */}
          <rect x="7" y="2" width="2" height="10" fill={C.gold} />
          <rect x="2" y="7" width="12" height="1" fill={C.gold} />
          <rect x="5" y="5" width="6" height="5" fill={C.gold} />
          <rect x="5" y="10" width="2" height="3" fill={C.gold} />
          <rect x="9" y="10" width="2" height="3" fill={C.gold} />
          <rect x="6" y="6" width="1" height="2" fill={C.cream} />
        </>
      );

    case 'mug':
      return (
        <>
          {/* Steam */}
          <rect x="5" y="2" width="1" height="2" fill={C.ink} opacity="0.45" />
          <rect x="9" y="1" width="1" height="3" fill={C.ink} opacity="0.45" />
          {/* Handle */}
          <rect x="11" y="7" width="3" height="5" fill={C.ink} />
          <rect x="11" y="8" width="2" height="3" fill={C.cream} />
          {/* Cup */}
          <rect x="3" y="5" width="9" height="9" fill={C.ink} />
          <rect x="4" y="6" width="7" height="7" fill={C.cream} />
          <rect x="4" y="6" width="7" height="2" fill={C.oak} />
        </>
      );

    case 'cloud':
      return (
        <>
          <rect x="5" y="4" width="6" height="7" fill={C.ink} />
          <rect x="2" y="7" width="12" height="4" fill={C.ink} />
          <rect x="3" y="6" width="10" height="4" fill={C.ink} />
          <rect x="6" y="5" width="4" height="5" fill={C.cream} />
          <rect x="3" y="7" width="10" height="3" fill={C.cream} />
          <rect x="4" y="9" width="8" height="1" fill={C.sky} />
        </>
      );

    case 'letter':
      return (
        <>
          <rect x="1" y="3" width="14" height="10" fill={C.ink} />
          <rect x="2" y="4" width="12" height="8" fill={C.cream} />
          {/* Envelope flap */}
          <rect x="2" y="5" width="2" height="1" fill={C.ink} />
          <rect x="12" y="5" width="2" height="1" fill={C.ink} />
          <rect x="4" y="6" width="2" height="1" fill={C.ink} />
          <rect x="10" y="6" width="2" height="1" fill={C.ink} />
          <rect x="6" y="7" width="4" height="1" fill={C.ink} />
          {/* Wax seal */}
          <rect x="7" y="8" width="2" height="2" fill={C.terra} />
        </>
      );

    case 'capsule':
      return (
        <>
          {/* Cork */}
          <rect x="5" y="1" width="6" height="3" fill={C.ink} />
          <rect x="6" y="2" width="4" height="1" fill={C.oak} />
          {/* Glass jar */}
          <rect x="3" y="4" width="10" height="11" fill={C.ink} />
          <rect x="4" y="5" width="8" height="9" fill={C.sky} />
          <rect x="5" y="6" width="2" height="7" fill={C.cream} />
          {/* Tiny star note inside */}
          <rect x="8" y="8" width="2" height="2" fill={C.gold} />
          <rect x="7" y="11" width="3" height="2" fill={C.peach} />
        </>
      );

    case 'pin':
      return (
        <>
          {/* Sticky note */}
          <rect x="2" y="4" width="11" height="10" fill={C.ink} />
          <rect x="3" y="5" width="9" height="8" fill={C.cream} />
          <rect x="4" y="8" width="6" height="1" fill={C.creamShade} />
          <rect x="4" y="10" width="5" height="1" fill={C.creamShade} />
          {/* Pushpin */}
          <rect x="6" y="1" width="4" height="4" fill={C.ink} />
          <rect x="7" y="2" width="2" height="2" fill={C.terra} />
          <rect x="7" y="5" width="1" height="2" fill={C.ink} />
        </>
      );

    case 'clock':
      return (
        <>
          <rect x="3" y="2" width="10" height="12" fill={C.ink} />
          <rect x="2" y="3" width="12" height="10" fill={C.ink} />
          <rect x="4" y="3" width="8" height="10" fill={C.cream} />
          <rect x="3" y="4" width="10" height="8" fill={C.cream} />
          {/* Hands */}
          <rect x="7" y="5" width="2" height="4" fill={C.ink} />
          <rect x="7" y="8" width="4" height="1" fill={C.terra} />
        </>
      );

    case 'window':
      return (
        <>
          <rect x="2" y="2" width="12" height="12" fill={C.ink} />
          <rect x="3" y="3" width="10" height="10" fill={C.cream} />
          <rect x="4" y="4" width="3" height="3" fill={C.sky} />
          <rect x="9" y="4" width="3" height="3" fill={C.sky} />
          <rect x="4" y="9" width="3" height="3" fill={C.sky} />
          <rect x="9" y="9" width="3" height="3" fill={C.sky} />
        </>
      );

    case 'pencil':
      return (
        <>
          <rect x="10" y="2" width="4" height="4" fill={C.ink} />
          <rect x="11" y="3" width="2" height="2" fill={C.peach} />
          <rect x="8" y="4" width="4" height="4" fill={C.ink} />
          <rect x="9" y="5" width="2" height="2" fill={C.gold} />
          <rect x="6" y="6" width="4" height="4" fill={C.ink} />
          <rect x="7" y="7" width="2" height="2" fill={C.oak} />
          <rect x="4" y="8" width="4" height="4" fill={C.ink} />
          <rect x="5" y="9" width="2" height="2" fill={C.oak} />
          <rect x="2" y="11" width="3" height="3" fill={C.ink} />
          <rect x="3" y="11" width="1" height="1" fill={C.cream} />
        </>
      );

    case 'music':
      return (
        <>
          <path
            d="M5.5 11.8V4.1L13 2.5V10.1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="5.5"
            y1="6.3"
            x2="13"
            y2="4.7"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <ellipse cx="4.1" cy="12.1" rx="2.2" ry="1.7" fill="currentColor" />
          <ellipse cx="11.6" cy="10.5" rx="2.2" ry="1.7" fill="currentColor" />
        </>
      );

    case 'mixer':
      return (
        <>
          <path
            d="M3 10V8a5 5 0 0 1 10 0v2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <rect x="1.8" y="8.6" width="2.9" height="4.8" rx="1.4" fill="currentColor" />
          <rect x="11.3" y="8.6" width="2.9" height="4.8" rx="1.4" fill="currentColor" />
        </>
      );

    case 'rain':
      return (
        <>
          <rect x="5" y="3" width="6" height="5" fill={C.ink} />
          <rect x="2" y="5" width="12" height="4" fill={C.ink} />
          <rect x="3" y="6" width="10" height="2" fill={C.cream} />
          <rect x="6" y="4" width="4" height="4" fill={C.cream} />
          {/* Raindrops */}
          <rect x="4" y="11" width="1" height="2" fill={C.slate} />
          <rect x="8" y="12" width="1" height="2" fill={C.slate} />
          <rect x="11" y="11" width="1" height="2" fill={C.slate} />
        </>
      );

    case 'bell':
      return (
        <>
          <rect x="7" y="2" width="2" height="2" fill={C.ink} />
          <rect x="4" y="4" width="8" height="6" fill={C.ink} />
          <rect x="3" y="10" width="10" height="2" fill={C.ink} />
          <rect x="5" y="5" width="6" height="5" fill={C.gold} />
          <rect x="4" y="10" width="8" height="1" fill={C.gold} />
          <rect x="7" y="12" width="2" height="2" fill={C.oak} />
        </>
      );

    case 'sun':
      return (
        <>
          <rect x="7" y="1" width="2" height="2" fill={C.ink} />
          <rect x="7" y="13" width="2" height="2" fill={C.ink} />
          <rect x="1" y="7" width="2" height="2" fill={C.ink} />
          <rect x="13" y="7" width="2" height="2" fill={C.ink} />
          <rect x="4" y="4" width="8" height="8" fill={C.ink} />
          <rect x="5" y="5" width="6" height="6" fill={C.gold} />
          <rect x="6" y="6" width="2" height="2" fill={C.cream} />
        </>
      );

    case 'sunset':
      return (
        <>
          <rect x="4" y="5" width="8" height="6" fill={C.ink} />
          <rect x="5" y="6" width="6" height="4" fill={C.peach} />
          <rect x="6" y="7" width="4" height="3" fill={C.gold} />
          <rect x="2" y="11" width="12" height="2" fill={C.ink} />
          <rect x="3" y="12" width="10" height="1" fill={C.terra} />
        </>
      );

    case 'moon':
      return (
        <>
          <rect x="5" y="2" width="5" height="2" fill={C.ink} />
          <rect x="3" y="4" width="5" height="8" fill={C.ink} />
          <rect x="5" y="12" width="6" height="2" fill={C.ink} />
          <rect x="6" y="3" width="3" height="2" fill={C.gold} />
          <rect x="4" y="5" width="3" height="6" fill={C.gold} />
          <rect x="6" y="11" width="4" height="2" fill={C.gold} />
          <rect x="11" y="4" width="2" height="2" fill={C.gold} />
        </>
      );

    case 'lock':
      return (
        <>
          <rect x="5" y="2" width="6" height="5" fill={C.ink} />
          <rect x="6" y="3" width="4" height="4" fill={C.cream} />
          <rect x="3" y="7" width="10" height="7" fill={C.ink} />
          <rect x="4" y="8" width="8" height="5" fill={C.peach} />
          <rect x="7" y="9" width="2" height="3" fill={C.ink} />
        </>
      );

    case 'lamp':
      return (
        <>
          <rect x="4" y="2" width="8" height="2" fill="currentColor" />
          <rect x="3" y="4" width="10" height="4" fill="currentColor" />
          <rect x="4" y="4" width="8" height="3" fill={C.gold} />
          <rect x="7" y="8" width="2" height="4" fill="currentColor" />
          <rect x="5" y="12" width="6" height="2" fill="currentColor" />
        </>
      );

    case 'sparkle':
      return (
        <>
          <rect x="7" y="2" width="2" height="12" fill={C.gold} />
          <rect x="2" y="7" width="12" height="2" fill={C.gold} />
          <rect x="6" y="6" width="4" height="4" fill={C.cream} />
        </>
      );

    case 'check':
      return (
        <>
          <rect x="11" y="4" width="2" height="2" fill="currentColor" />
          <rect x="9" y="6" width="2" height="2" fill="currentColor" />
          <rect x="7" y="8" width="2" height="2" fill="currentColor" />
          <rect x="5" y="10" width="2" height="2" fill="currentColor" />
          <rect x="3" y="8" width="2" height="2" fill="currentColor" />
        </>
      );

    case 'camera':
      return (
        <>
          {/* Flash */}
          <rect x="5" y="2" width="6" height="2" fill={C.ink} />
          <rect x="6" y="3" width="4" height="1" fill={C.gold} />
          {/* Body */}
          <rect x="2" y="4" width="12" height="9" fill={C.ink} />
          <rect x="3" y="5" width="10" height="7" fill={C.peach} />
          <rect x="3" y="5" width="10" height="2" fill={C.cream} />
          {/* Lens */}
          <rect x="6" y="7" width="4" height="4" fill={C.ink} />
          <rect x="7" y="8" width="2" height="2" fill={C.sky} />
          {/* Shutter dot */}
          <rect x="11" y="6" width="1" height="1" fill={C.terra} />
        </>
      );

    case 'laptop':
      return (
        <>
          {/* Screen lid */}
          <rect x="3" y="2" width="10" height="8" fill={C.ink} />
          <rect x="4" y="3" width="8" height="6" fill={C.sky} />
          {/* Tiny heart/cam dot */}
          <rect x="7" y="5" width="2" height="2" fill={C.peach} />
          {/* Base keyboard */}
          <rect x="1" y="10" width="14" height="3" fill={C.ink} />
          <rect x="2" y="11" width="12" height="1" fill={C.cream} />
        </>
      );

    case 'brush':
      return (
        <>
          {/* Easel/brush tip */}
          <rect x="10" y="2" width="4" height="4" fill={C.ink} />
          <rect x="11" y="3" width="2" height="2" fill={C.terra} />
          <rect x="8" y="4" width="3" height="3" fill={C.gold} />
          {/* Handle */}
          <rect x="6" y="6" width="3" height="3" fill={C.ink} />
          <rect x="7" y="7" width="1" height="1" fill={C.oak} />
          <rect x="4" y="8" width="3" height="3" fill={C.ink} />
          <rect x="5" y="9" width="1" height="1" fill={C.oak} />
          <rect x="2" y="10" width="3" height="4" fill={C.ink} />
          <rect x="3" y="11" width="1" height="2" fill={C.oliveLight} />
        </>
      );

    case 'puzzle':
      return (
        <>
          {/* Puzzle piece */}
          <rect x="6" y="1" width="4" height="3" fill={C.ink} />
          <rect x="7" y="2" width="2" height="2" fill={C.oliveLight} />
          <rect x="2" y="4" width="10" height="10" fill={C.ink} />
          <rect x="12" y="7" width="3" height="4" fill={C.ink} />
          <rect x="3" y="5" width="8" height="8" fill={C.olive} />
          <rect x="11" y="8" width="3" height="2" fill={C.oliveLight} />
          <rect x="4" y="6" width="2" height="2" fill={C.cream} />
        </>
      );

    case 'heart':
      return (
        <>
          <rect x="2" y="3" width="5" height="4" fill={C.ink} />
          <rect x="9" y="3" width="5" height="4" fill={C.ink} />
          <rect x="1" y="5" width="14" height="4" fill={C.ink} />
          <rect x="3" y="9" width="10" height="2" fill={C.ink} />
          <rect x="5" y="11" width="6" height="2" fill={C.ink} />
          <rect x="7" y="13" width="2" height="1" fill={C.ink} />
          <rect x="3" y="4" width="3" height="3" fill={C.terra} />
          <rect x="10" y="4" width="3" height="3" fill={C.terra} />
          <rect x="2" y="5" width="12" height="3" fill={C.terra} />
          <rect x="4" y="8" width="8" height="2" fill={C.terra} />
          <rect x="6" y="10" width="4" height="2" fill={C.terra} />
          <rect x="3" y="5" width="2" height="1" fill={C.cream} />
        </>
      );

    case 'palette':
      return (
        <>
          <rect x="4" y="2" width="8" height="12" fill={C.ink} />
          <rect x="2" y="4" width="12" height="8" fill={C.ink} />
          <rect x="4" y="3" width="8" height="10" fill={C.cream} />
          <rect x="3" y="4" width="10" height="8" fill={C.cream} />
          <rect x="5" y="5" width="2" height="2" fill={C.peach} />
          <rect x="9" y="5" width="2" height="2" fill={C.olive} />
          <rect x="5" y="9" width="2" height="2" fill={C.gold} />
          <rect x="9" y="9" width="2" height="2" fill={C.slate} />
        </>
      );
  }
}
