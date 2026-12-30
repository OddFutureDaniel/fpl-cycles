"use client";

import { useState } from "react";
import { CloseButton, Modal } from "./Modal";
import { btn } from "./ui";

export function RoundupButton({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className={btn.primary}>
        Round-up
      </button>
      {open && (
        <Modal label="WhatsApp round-up" onClose={() => setOpen(false)}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Round-up for the group</h2>
            <CloseButton onClick={() => setOpen(false)} />
          </div>
          <pre className="max-h-[50vh] overflow-auto rounded-md bg-surface-2 p-3 text-left font-sans text-sm whitespace-pre-wrap">{text}</pre>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={copy} className={btn.tertiary}>
              {copied ? "Copied" : "Copy text"}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={btn.primary}>
              Open WhatsApp
            </a>
          </div>
        </Modal>
      )}
    </>
  );
}
