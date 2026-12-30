const lines: [string, string?][] = [
  ["10:42:07 deal.closed_won received"],
  ["10:42:08 company match: existing → update"],
  ["10:42:09 invoice create: 429 rate limited", "text-[#ffd27a]"],
  ["10:42:11 retry 1 after backoff"],
  ["10:42:12 invoice created, key stored", "text-[#7fe0b5]"],
  ["10:42:12 duplicate event: skipped"],
];

export function SyncLog() {
  return (
    <figure className="flex min-w-0 flex-col gap-2.5 self-center rounded-lg border border-ink-700 bg-ink-800 p-6 font-mono text-[0.8125rem]">
      <figcaption className="border-b border-ink-700 pb-3 text-on-dark">Illustrative sync log</figcaption>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Illustrative sync log entries">
        {lines.map(([text, color]) => <p key={text} className={`whitespace-pre ${color ?? ""}`}>{text}</p>)}
      </div>
    </figure>
  );
}
