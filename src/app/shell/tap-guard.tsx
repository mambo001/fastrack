import { createContext, useContext, type PropsWithChildren } from "react";
import { createPortal } from "react-dom";

import { useTapPause } from "../../lib/tap-pause";

const PauseTapsContext = createContext<() => void>(() => undefined);

/**
 * Keeps the second tap of an accidental double tap from doing anything.
 *
 * A tap can change what is under the finger: Start turns into Break, a sheet
 * slides up or away, a row moves into the place of a deleted one. The second
 * tap would then act on something the person never saw. Whatever makes such a
 * change calls usePauseTaps() first, and for a moment an invisible layer over
 * the whole screen takes every tap. Covering everything, rather than only
 * the controls that are known to swap places, leaves no case to forget.
 *
 * Only taps and clicks are held back. Scrolling and the keyboard carry on.
 */
export function TapGuard({ children }: PropsWithChildren) {
  const [tapsPaused, pauseTaps] = useTapPause();

  return (
    <PauseTapsContext.Provider value={pauseTaps}>
      {children}
      {tapsPaused &&
        createPortal(
          <div
            aria-hidden="true"
            style={{ position: "fixed", inset: 0, zIndex: 2147483647 }}
          />,
          document.body,
        )}
    </PauseTapsContext.Provider>
  );
}

/**
 * Returns the function that holds taps back for a moment. Call it at the
 * start of a handler, before anything that waits.
 */
export function usePauseTaps(): () => void {
  return useContext(PauseTapsContext);
}
