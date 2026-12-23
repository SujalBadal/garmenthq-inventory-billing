import { useEffect, useRef } from "react";

export default function ConfirmDialog({ open, title, description, confirmLabel = "Confirm", tone = "primary", busy = false, onConfirm, onCancel }) {
  const cancelRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    cancelRef.current?.focus();
    const onKeyDown = event => {
      if (event.key === "Escape" && !busy) onCancel();
      if (event.key === "Tab") {
        const dialog = event.currentTarget.querySelector("[role='dialog']");
        const buttons = [...dialog.querySelectorAll("button:not(:disabled)")];
        if (buttons.length < 2) return;
        if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1).focus(); }
        else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0].focus(); }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;
  return <div className="confirm-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
    <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description">
      <span className={`confirm-icon ${tone === "danger" ? "danger" : ""}`} aria-hidden="true">{tone === "danger" ? "!" : "✓"}</span>
      <h2 id="confirm-title">{title}</h2><p id="confirm-description">{description}</p>
      <div className="confirm-actions"><button ref={cancelRef} className="button button-light" disabled={busy} onClick={onCancel}>Cancel</button><button className={`button ${tone === "danger" ? "button-danger-outline" : "button-primary"}`} disabled={busy} onClick={onConfirm}>{busy ? "Please wait…" : confirmLabel}</button></div>
    </section>
  </div>;
}

