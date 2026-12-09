import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

/**
 * Cloudflare Turnstile "Verify you are human" box.
 * Renders nothing when VITE_TURNSTILE_SITE_KEY is not set.
 *
 * A token can only be used once, so call ref.current.reset() after any failed
 * submit (wrong password, email taken...) to get a fresh token.
 */
declare global { interface Window { turnstile?: any } }

export interface TurnstileHandle { reset: () => void }

export const TURNSTILE_SITE_KEY = (import.meta as any).env?.VITE_TURNSTILE_SITE_KEY as string | undefined;

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve) => {
    let s = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    if (!s) {
      s = document.createElement("script");
      s.src = SCRIPT_SRC;
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", () => resolve());
    if (window.turnstile) resolve();
  });
}

const TurnstileWidget = forwardRef<TurnstileHandle, { onToken: (t: string) => void }>(({ onToken }, ref) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);

  useImperativeHandle(ref, () => ({
    reset: () => {
      onToken("");
      if (window.turnstile && widgetId.current !== null) window.turnstile.reset(widgetId.current);
    },
  }));

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let cancelled = false;
    loadScript().then(() => {
      if (cancelled || !boxRef.current || !window.turnstile || widgetId.current !== null) return;
      widgetId.current = window.turnstile.render(boxRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        callback: (t: string) => onToken(t),
        "expired-callback": () => onToken(""),
        "error-callback": () => onToken(""),
      });
    });
    return () => {
      cancelled = true;
      if (window.turnstile && widgetId.current !== null) {
        try { window.turnstile.remove(widgetId.current); } catch { /* already gone */ }
      }
      widgetId.current = null;
    };
  }, []);

  return TURNSTILE_SITE_KEY ? <div ref={boxRef} className="flex justify-center" /> : null;
});

export default TurnstileWidget;
