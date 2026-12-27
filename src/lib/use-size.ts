import { useCallback, useRef, useState } from "react";

export interface Size {
  width: number;
  height: number;
}

/**
 * The size of an element, kept up to date as it changes. Attach the returned
 * ref to the element; the size is null until it is on the page.
 */
export function useSize<T extends Element>(): [
  ref: (element: T | null) => void,
  size: Size | null,
] {
  const [size, setSize] = useState<Size | null>(null);
  const observer = useRef<ResizeObserver | null>(null);

  const ref = useCallback((element: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!element) return;

    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize((current) =>
        current && current.width === width && current.height === height
          ? current
          : { width, height },
      );
    };
    // Measured right away, so the first paint already has the right size.
    measure();
    observer.current = new ResizeObserver(measure);
    observer.current.observe(element);
  }, []);

  return [ref, size];
}
