import { useCallback, useEffect, useRef, useState } from "react";

/** Longer than the gap between the two taps of a double tap. */
const PAUSE_MS = 700;

/**
 * Keeps the second tap of an accidental double tap from doing anything.
 *
 * A tap can change what is under the finger: Start turns into Break, the
 * next row moves up into the place of a deleted one, a toast slides in. The
 * second tap then acts on something the person never saw. Call `pauseTaps`
 * in the handler of such a tap, and disable every control that can end up in
 * its place while `tapsPaused` is true.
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
