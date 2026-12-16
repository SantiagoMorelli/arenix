import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/**
 * Help mode for the stats screens, in the Marcador style (words, no icons).
 *
 *   <HelpToggle on={...} onChange={...} />
 *       "Explain" pill at the top of a stats screen. When it is on, every
 *       section shows its plain-English note straight under its title, so
 *       there is nothing else to tap.
 *   <SectionLabelWithHelp helpMode={...} explanation={...}>Label</…>
 *       Bebas section title (28px) with the note under it in help mode.
 *       (`color` is still accepted and ignored: titles are always text-text.)
 *   <HelpInlineButton helpMode={...} open={...} onToggle={...} />
 *       Small "What's this?" text button for spots without a section title.
 *       Pair it with an <InfoPanel>.
 *   <InfoPanel open={...}>…</InfoPanel>
 *       The note itself: a quiet alt-coloured box that opens in place.
 *   <HelpDiscoveryHint show={...} onDismiss={...} text?={...} />
 *       One-time tip pointing at the Explain control.
 */

export function HelpToggle({ on, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      aria-pressed={on}
      aria-label={on ? "Hide stat explanations" : "Show stat explanations"}
      className={`flex-shrink-0 h-9 px-3.5 rounded-full border-0 text-[14px] font-semibold cursor-pointer transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        on ? "bg-accent text-on-accent" : "bg-surface text-dim"
      }`}
    >
      Explain
    </button>
  );
}

export function SectionLabelWithHelp({ children, helpMode, explanation }) {
  const showNote = !!helpMode && !!explanation;
  return (
    <>
      <h2 className="m-0 mb-2 font-display font-normal text-[28px] leading-none text-text">{children}</h2>
      <InfoPanel open={showNote}>{explanation}</InfoPanel>
    </>
  );
}

/**
 * Animated inline note (grid-rows trick, no measuring). Adds bottom margin
 * only when open so spacing is unchanged when help mode is off.
 */
export function InfoPanel({ open, children }) {
  return (
    <div
      className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${
        open ? "grid-rows-[1fr] mb-3" : "grid-rows-[0fr]"
      }`}
    >
      <div className="overflow-hidden min-h-0">
        {/* Full text colour: small grey text on the alt fill is hard to read in the sun. */}
        <div className="bg-alt rounded-[12px] px-3.5 py-3 text-[14px] leading-[1.5] text-text">
          {children}
        </div>
      </div>
    </div>
  );
}

/** "What's this?" / "Hide" text button; renders nothing outside help mode. */
export function HelpInlineButton({ helpMode, open, onToggle }) {
  if (!helpMode) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={open}
      className="shrink-0 min-h-11 -my-2 bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer"
    >
      {open ? "Hide" : "What's this?"}
    </button>
  );
}

/**
 * One-time tip for the help control. Screens that own a <HelpToggle> render
 * this under it, gated by the shared `arenix-help-hint-seen` flag so it shows
 * once, on whichever stats screen the user opens first. `text` overrides the
 * default sentence (for screens where Explain sits in a ⋯ menu).
 */
export function HelpDiscoveryHint({ show, onDismiss, text }) {
  // Show it on one screen only: once it has been on screen, leaving that
  // screen counts as seen, so it doesn't come back on the next one.
  const dismissRef = useRef(onDismiss);
  useEffect(() => { dismissRef.current = onDismiss; });
  useEffect(() => {
    if (!show) return undefined;
    return () => dismissRef.current?.();
  }, [show]);

  if (!show) return null;
  return (
    <div className="flex items-start gap-3 bg-surface rounded-[18px] pl-4 pr-2 py-3 mb-3">
      <span className="flex-1 min-w-0">
        <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-accent">Tip</span>
        <span className="block text-[15px] text-text leading-snug mt-0.5">
          {text || "New to volleyball stats? Tap Explain at the top for plain-English notes."}
        </span>
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center border-0 cursor-pointer bg-transparent text-dim"
      >
        <X size={16} />
      </button>
    </div>
  );
}
