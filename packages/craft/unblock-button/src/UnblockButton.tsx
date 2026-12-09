import {
  useEffect,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type Ref,
  type RefObject,
} from 'react';
import { actionEvent, defineUnblockButton, tagName, type UnblockButtonElement } from './element.js';

export type DisabledAction =
  { label: string; href: string } | { label: string; onPress: () => void };

/** A reason alone doesn't type-check: it comes with a field to fix or an action to take. */
export type Disabled =
  | { reason: string; fix: string | RefObject<HTMLElement | null> }
  | { reason: string; action: DisabledAction };

/**
 * What to say when several things block the button. `{count}` is replaced with the number. Pass
 * one string, or one per plural form of the page's language (`one`, `few`, `many`, `other`…).
 */
export type Remaining = string | Partial<Record<Intl.LDMLPluralRule, string>>;

export type UnblockButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> & {
  disabled?: false | Disabled | undefined;
  remaining?: Remaining | undefined;
  ref?: Ref<HTMLButtonElement> | undefined;
};

interface HostAttributes {
  ref?: Ref<UnblockButtonElement>;
  [remaining: `disabled-remaining${string}`]: string | undefined;
  'disabled-reason'?: string | undefined;
  'disabled-fix'?: string | undefined;
  'disabled-action'?: string | undefined;
  'disabled-action-href'?: string | undefined;
  children?: React.ReactNode;
}

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- JSX types for custom elements live in this namespace.
  namespace JSX {
    interface IntrinsicElements {
      [tagName]: HostAttributes;
    }
  }
}

// useLayoutEffect warns during server rendering in older React; the fix ref only matters in a browser.
const useBrowserLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

function remainingAttributes(remaining: Remaining | undefined): Record<string, string> {
  if (remaining === undefined) return {};
  if (typeof remaining === 'string') return { 'disabled-remaining': remaining };
  return Object.fromEntries(
    Object.entries(remaining).map(([category, text]) => [`disabled-remaining-${category}`, text]),
  );
}

export function UnblockButton({
  disabled,
  remaining,
  children,
  ref,
  ...button
}: UnblockButtonProps) {
  const host = useRef<UnblockButtonElement>(null);
  const reason = disabled ? disabled.reason : undefined;
  const fix = disabled && 'fix' in disabled ? disabled.fix : undefined;
  const action = disabled && 'action' in disabled ? disabled.action : undefined;
  const onPress = action && 'onPress' in action ? action.onPress : undefined;

  useEffect(defineUnblockButton, []);

  useBrowserLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    element.fixElement = typeof fix === 'object' ? fix.current : null;
  });

  useEffect(() => {
    const element = host.current;
    if (!element || !onPress) return;
    element.addEventListener(actionEvent, onPress);
    return () => {
      element.removeEventListener(actionEvent, onPress);
    };
  }, [onPress]);

  return (
    <unblock-button
      ref={host}
      disabled-reason={reason}
      disabled-fix={typeof fix === 'string' ? fix : undefined}
      disabled-action={action?.label}
      disabled-action-href={action && 'href' in action ? action.href : undefined}
      {...remainingAttributes(remaining)}
    >
      <button type="button" {...button} ref={ref}>
        {children}
      </button>
    </unblock-button>
  );
}
