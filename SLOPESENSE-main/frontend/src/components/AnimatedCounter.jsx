import React, { useEffect, useState, useRef } from 'react';

export default function AnimatedCounter({ value, duration = 1100, prefix = '', suffix = '' }) {
  const [displayValue, setDisplayValue] = useState(() => {
    const num = Number(value);
    return isNaN(num) ? value : 0;
  });
  const prevValueRef = useRef(0);

  useEffect(() => {
    const target = Number(value);
    if (isNaN(target)) {
      setDisplayValue(value);
      return;
    }

    const start = prevValueRef.current || 0;
    const startTime = performance.now();
    let animId;

    const updateCounter = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (target - start) * eased);

      setDisplayValue(current);

      if (progress < 1) {
        animId = requestAnimationFrame(updateCounter);
      } else {
        prevValueRef.current = target;
      }
    };

    animId = requestAnimationFrame(updateCounter);

    return () => cancelAnimationFrame(animId);
  }, [value, duration]);

  if (value === null || value === undefined || isNaN(Number(value))) {
    return <span>{value ?? '...'}</span>;
  }

  return (
    <span className="animated-counter-value">
      {prefix}
      {typeof displayValue === 'number' ? displayValue.toLocaleString() : displayValue}
      {suffix}
    </span>
  );
}
