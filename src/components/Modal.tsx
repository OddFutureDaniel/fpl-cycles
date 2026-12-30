"use client";

import { useEffect } from "react";

/** Shared modal: 12px radius, large shadow, bottom sheet on phones, Figma "remove" icon to close */
export function Modal({ label, onClose, children, wide }: { label: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-primary/50 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`w-full ${wide ? "max-w-lg" : "max-w-md"} rounded-t-xl bg-surface p-5 text-left text-primary shadow-lg sm:rounded-xl sm:p-6`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label="Close" className="-m-1 shrink-0 rounded-full p-1 transition-opacity duration-150 hover:opacity-80">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/remove.png" alt="" width={28} height={28} />
    </button>
  );
}
