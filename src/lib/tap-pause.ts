import { useCallback, useEffect, useRef, useState } from "react";

/** Longer than the gap between the two taps of a double tap. */
const PAUSE_MS = 700;

/**
 * A switch that turns itself off again: `pauseTaps` sets `tapsPaused` for
 * long enough to outlast the second tap of an accidental double tap. What is
 * done with it is up to the caller; see TapGuard.
 */
export function useTapPause(): readonly [
  tapsPaused: boolean,
  pauseTaps: () => void,
] {
  const [tapsPaused, setTapsPaused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const pauseTaps = useCallback(() => {
    clearTimeout(timer.current);
    setTapsPaused(true);
    timer.current = setTimeout(() => setTapsPaused(false), PAUSE_MS);
  }, []);

  return [tapsPaused, pauseTaps];
}
