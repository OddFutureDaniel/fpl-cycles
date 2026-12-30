"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useMe } from "@/components/me";
import { input } from "../ui";

export function H2HPicker({ managers, a, b }: { managers: { entry: number; name: string }[]; a: number; b: number }) {
  const router = useRouter();
  const params = useSearchParams();
  const me = useMe();
  const go = (na: number, nb: number) => router.replace(`/?view=h2h&a=${na}&b=${nb}`, { scroll: false });

  // No pair chosen in the URL: start from me vs whoever the server put opposite
  useEffect(() => {
    if (!me || params.get("a") || me === a) return;
    go(me, me === b ? a : b);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  const select = (value: number, other: number, onPick: (n: number) => void) => (
    <select
      value={value}
      onChange={(e) => onPick(Number(e.target.value))}
      className={`${input} min-w-0 font-bold`}
    >
      {managers.map((m) => (
        <option key={m.entry} value={m.entry} disabled={m.entry === other}>
          {m.name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
      {select(a, b, (n) => go(n, b))}
      <button onClick={() => go(b, a)} className="min-h-11 min-w-11 rounded-md text-lg text-primary transition-colors duration-150 hover:bg-surface-2" aria-label="Swap managers">
        ⇄
      </button>
      {select(b, a, (n) => go(a, n))}
    </div>
  );
}
