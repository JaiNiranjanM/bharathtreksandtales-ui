"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CONSENT_SECTIONS as SECTIONS } from "@/lib/consent";


/** The participant consent and declaration, shown in a popup. Agreeing ticks the box on the form and closes it. */
export function ConsentDialog({ open, onClose, onAgree }: { open: boolean; onClose: () => void; onAgree: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [readAll, setReadAll] = useState(false);

  function check() {
    const el = scroller.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 24) setReadAll(true);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Participant consent and declaration"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-foreground/15 bg-background shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-foreground/10 p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide opacity-60">Bharath Treks and Tales (BTT)</p>
            <h2 className="font-heading text-xl font-bold">Participant Consent &amp; Declaration</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-md p-1.5 opacity-60 hover:bg-foreground/5 hover:opacity-100">
            <X size={18} />
          </button>
        </div>

        <div
          ref={(el) => {
            scroller.current = el;
            // A short screen may show everything at once; then there is nothing left to scroll.
            if (el && el.scrollHeight <= el.clientHeight + 24) queueMicrotask(() => setReadAll(true));
          }}
          onScroll={check}
          className="space-y-5 overflow-y-auto p-5 text-sm leading-relaxed"
        >
          <p className="opacity-80">Your name, age, phone and emergency contact are taken from the form you are filling in.</p>
          {SECTIONS.map((s, i) => (
            <section key={s.title} className="space-y-2">
              <h3 className="font-semibold">
                {i + 1}. {s.title}
              </h3>
              {s.intro?.map((p) => (
                <p key={p} className="opacity-85">
                  {p}
                </p>
              ))}
              {s.list && (
                <ul className="list-disc space-y-1 pl-5 opacity-85">
                  {s.list.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              )}
              {s.after?.map((p) => (
                <p key={p} className="opacity-85">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-foreground/10 p-4">
          <p className="text-xs opacity-60">{readAll ? "Thank you for reading." : "Scroll to the end to enable the button."}</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button type="button" variant="saffron" size="sm" disabled={!readAll} onClick={onAgree}>
              I have read and I agree
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
