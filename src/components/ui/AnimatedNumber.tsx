import { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Displays a numeric value with a crisp spring pop up or down whenever it changes.
 */
export function AnimatedNumber({ value, className = '', style }: AnimatedNumberProps) {
  const prevRef = useRef<number>(value);
  const [animState, setAnimState] = useState<{ key: number; dir: 'up' | 'down' | null }>({
    key: 0,
    dir: null,
  });

  useEffect(() => {
    if (prevRef.current === value) return;
    const dir = value > prevRef.current ? 'up' : 'down';
    prevRef.current = value;
    setAnimState((prev) => ({ key: prev.key + 1, dir }));
  }, [value]);

  const animClass =
    animState.dir === 'up'
      ? 'animate-num-up'
      : animState.dir === 'down'
        ? 'animate-num-down'
        : '';

  return (
    <span
      key={animState.key}
      className={`tabular-nums inline-block ${animClass} ${className}`}
      style={style}
    >
      {value}
    </span>
  );
}
