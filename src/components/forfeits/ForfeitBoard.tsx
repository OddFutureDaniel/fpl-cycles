"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { btn, h3, input } from "../ui";

type Item = { id: string; text: string; votes: number; createdAt: number; voted: boolean };
const MAX = 140;
const sortItems = (list: Item[]) => [...list].sort((a, b) => b.votes - a.votes || a.createdAt - b.createdAt);

export function ForfeitBoard(props: {
  cycle: number;
  endGw: number;
  open: boolean;
  initial: Item[];
  /** Who finished (or is currently) bottom of the cycle */
  loser: string | null;
}) {
  const { cycle, endGw, open, loser } = props;
  const [items, setItems] = useState(() => sortItems(props.initial));
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Suggestions with a vote request in flight; their buttons are disabled meanwhile
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const inFlight = useRef(0);

  const refresh = useCallback(async () => {
    if (inFlight.current) return; // don't overwrite a vote that's still saving
    const res = await fetch(`/api/forfeits/${cycle}`, { cache: "no-store" });
    if (res.ok) setItems(sortItems((await res.json()).items));
  }, [cycle]);

  useEffect(() => {
    if (!open) return;
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), 30_000);
    return () => clearInterval(id);
  }, [open, refresh]);

  // One upvote per suggestion: tapping again takes it back
  const toggle = async (item: Item) => {
    const on = !item.voted;
    const apply = (votes: number, voted: boolean) =>
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, votes, voted } : i)));
    apply(item.votes + (on ? 1 : -1), on); // optimistic
    setSaving((s) => new Set(s).add(item.id));
    inFlight.current++;
    setError(null);
    const res = await fetch(`/api/forfeits/${cycle}/${item.id}/vote`, { method: on ? "POST" : "DELETE" });
    inFlight.current--;
    setSaving((s) => {
      const next = new Set(s);
      next.delete(item.id);
      return next;
    });
    if (res.ok) {
      const { votes, voted } = await res.json();
      apply(votes, voted);
    } else {
      setError((await res.json().catch(() => ({}))).error ?? "Vote didn’t save");
      refresh();
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/forfeits/${cycle}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    setBusy(false);
    if (res.ok) {
      const item = await res.json();
      setItems((list) => sortItems([...list, item]));
      setText("");
    } else {
      setError((await res.json().catch(() => ({}))).error ?? "Couldn’t add that");
    }
  };

  const winner = !open ? items[0] : null;

  return (
    <section className="space-y-4 pt-4">
      <div>
        <h3 className={h3}>Forfeit vote</h3>
        <p className="mt-1 text-sm text-secondary">
          {open
            ? `Suggest as many as you like and upvote the ones you want: one vote each per suggestion, tap again to take it back. Whatever's top when GW${endGw} is final is the forfeit for whoever finishes bottom.`
            : "Voting closed when the cycle finished."}
        </p>
      </div>

      {winner && (
        <div className="rounded-lg bg-error-bg px-4 py-3">
          <div className="text-xs font-bold text-error">Forfeit{loser ? ` for ${loser}` : ""}</div>
          <div className="text-lg font-bold">{winner.text}</div>
          <div className="text-[13px] text-secondary">{winner.votes} votes</div>
        </div>
      )}
      {open && loser && (
        <p className="text-sm">
          Currently bottom: <span className="font-bold">{loser}</span>
        </p>
      )}

      {open && (
        <form onSubmit={submit} className="flex gap-2">
          <div className="relative flex-1">
            <input
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, MAX))}
              placeholder="Suggest a forfeit…"
              aria-label="Suggest a forfeit"
              className={`${input} pr-12`}
            />
            {text.length > MAX - 30 && (
              <span className="absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted">{MAX - text.length}</span>
            )}
          </div>
          <button disabled={!text.trim() || busy} className={btn.primary}>
            Suggest
          </button>
        </form>
      )}
      {error && <p className="text-sm text-error">{error}</p>}

      <div className="divide-y divide-line rounded-lg border border-line bg-surface">
        {items.length === 0 && <p className="px-4 py-6 text-center text-sm text-secondary">No suggestions yet. Get the ball rolling.</p>}
        {items.map((item, i) => (
          <div key={item.id} className="flex min-h-14 items-center gap-3 px-3 py-2 sm:px-4">
            <span className="w-5 text-right text-sm text-secondary">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="text-sm break-words">{item.text}</div>
              {i === 0 && item.votes > 0 && open && <div className="text-xs font-bold text-gold">Leading</div>}
            </div>
            {open ? (
              <button
                onClick={() => toggle(item)}
                disabled={saving.has(item.id)}
                aria-pressed={item.voted}
                aria-label={`${item.voted ? "Remove upvote" : "Upvote"}: ${item.text}`}
                className={`flex min-h-11 min-w-14 flex-col items-center justify-center rounded-md border px-2 transition-colors duration-150 ${
                  item.voted ? "border-brand-green bg-brand-green text-primary" : "border-line-strong hover:bg-surface-2"
                }`}
              >
                <span className="text-xs leading-none">▲</span>
                <span className="text-sm font-bold">{item.votes}</span>
              </button>
            ) : (
              <span className="min-w-14 text-center text-sm font-bold">{item.votes}</span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
