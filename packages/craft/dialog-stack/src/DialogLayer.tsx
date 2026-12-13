import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { dialogStack, type Layer, type Urgency } from './element.js';

export interface DialogLayerProps {
  /** Whether the layer is in the stack. Set it back to false, or let the person close it. */
  open: boolean;
  /** Called with the value it closed with, whoever closed it. */
  onClose?: ((value: unknown) => void) | undefined;
  owner?: string | undefined;
  urgency?: Urgency | undefined;
  /** Its name in the trail. Defaults to its first heading. */
  name?: string | undefined;
  /** Where focus goes when it opens, by `id` inside the layer. */
  initialFocus?: string | undefined;
  /** Asked before a person closes it. Return false to keep it open. */
  canClose?: (() => boolean) | undefined;
  children?: ReactNode;
}

// The layer has to open in the same task as the click that opened it, so the stack can tell it
// joined that layer's flow. Layout effects run in that task; passive effects may not.
const useBrowserLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Renders its children into a layer of the page's stack. The stack moves the layer's element
 * around, so React renders into an element it doesn't own, through a portal.
 */
export function DialogLayer({
  open,
  onClose,
  owner,
  urgency,
  name,
  initialFocus,
  canClose,
  children,
}: DialogLayerProps) {
  const [element] = useState(() =>
    typeof document === 'undefined' ? null : document.createElement('section'),
  );
  const layer = useRef<Layer | null>(null);
  const closed = useRef(onClose);
  closed.current = onClose;
  const guard = useRef(canClose);
  guard.current = canClose;

  useBrowserLayoutEffect(() => {
    if (!element || !open) return;
    const opened = dialogStack().open(element, {
      owner,
      urgency,
      name,
      canClose: () => guard.current?.() !== false,
      focus: initialFocus
        ? element.querySelector<HTMLElement>(`#${CSS.escape(initialFocus)}`)
        : null,
    });
    layer.current = opened;
    void opened.result.then((value) => {
      if (layer.current === opened) closed.current?.(value);
    });
    return () => {
      layer.current = null;
      opened.close();
    };
    // Options apply when it opens; changing them while open would mean reopening it.
  }, [element, open]);

  return element && open ? createPortal(children, element) : null;
}
