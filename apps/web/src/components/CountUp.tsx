import React, { useEffect, useState } from 'react';

export const CountUp: React.FC<{ target: number; duration?: number; className?: string }> = ({
  target,
  duration = 550,
  className,
}) => {
  const [val, setVal] = useState(target);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setVal(target);
      return;
    }
    const start = performance.now();
    const from = 0;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(from + (target - from) * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return <span className={className}>{val}</span>;
};
