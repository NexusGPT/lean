// lane w9du (design/w9du-hook-rerender.md): hooks whose state follows their arguments across renders
import { useEffect, useRef, useState } from "react";

// the value, once it held still for the delay: each new value restarts the wait
export function useSettled<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setSettled(value);
    }, delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return settled;
}

// the argument of the render before this one
export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined);
  const [previous, setPrevious] = useState<T | undefined>(undefined);
  useEffect(() => {
    setPrevious(ref.current);
    ref.current = value;
  }, [value]);
  return previous;
}
