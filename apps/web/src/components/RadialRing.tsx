import React from 'react';

interface RingProps {
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  color: string;
  trackColor?: string;
  glow?: string;
  children?: React.ReactNode;
}

export const RadialRing: React.FC<RingProps> = ({
  value,
  max,
  size = 132,
  strokeWidth = 10,
  color,
  trackColor = 'rgba(255,255,255,0.09)',
  glow,
  children,
}) => {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const offset = circ * (1 - ratio);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        style={glow ? { filter: `drop-shadow(0 0 12px ${glow})` } : undefined}
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        {children}
      </div>
    </div>
  );
};
