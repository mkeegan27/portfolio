import { useEffect, useRef, type ReactNode } from 'react';
import {
  defineSrCaptions,
  sayEvent,
  tagName,
  type Caption,
  type CaptionsText,
  type SrCaptionsElement,
} from './element.js';

export interface SrCaptionsProps {
  /** Offers a button that reads the captions aloud with the browser's voice. Off until pressed. */
  speak?: boolean | undefined;
  /** Words a minute. Defaults to 200. */
  rate?: number | undefined;
  /** Replaces any of the interface text. The spoken words themselves can't be changed. */
  text?: Partial<CaptionsText> | undefined;
  onSay?: ((caption: Caption) => void) | undefined;
  children?: ReactNode;
}

type HostAttributes = {
  ref?: React.Ref<SrCaptionsElement>;
  speak?: '' | undefined;
  rate?: number | undefined;
  children?: ReactNode;
} & { [text: `text-${string}`]: string | undefined };

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- JSX types for custom elements live in this namespace.
  namespace JSX {
    interface IntrinsicElements {
      [tagName]: HostAttributes;
    }
  }
}

function textAttributes(text: Partial<CaptionsText> | undefined): Record<string, string> {
  return Object.fromEntries(
    Object.entries(text ?? {}).map(([key, value]) => [
      `text-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
      value,
    ]),
  );
}

export function SrCaptions({ speak, rate, text, onSay, children }: SrCaptionsProps) {
  const host = useRef<SrCaptionsElement>(null);

  useEffect(defineSrCaptions, []);

  useEffect(() => {
    const element = host.current;
    if (!element || !onSay) return;
    const listener = (event: Event) => {
      onSay((event as CustomEvent<Caption>).detail);
    };
    element.addEventListener(sayEvent, listener);
    return () => {
      element.removeEventListener(sayEvent, listener);
    };
  }, [onSay]);

  return (
    <sr-captions ref={host} speak={speak ? '' : undefined} rate={rate} {...textAttributes(text)}>
      {children}
    </sr-captions>
  );
}
