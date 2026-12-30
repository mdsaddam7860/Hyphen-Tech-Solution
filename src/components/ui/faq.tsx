import type { Faq } from "@/content/types";

export function FaqList({ items }: { items: Faq[] }) {
  return (
    <div>
      {items.map((f) => (
        <details key={f.question} className="border-t border-line">
          <summary className="min-h-11 py-3 font-semibold">{f.question}</summary>
          <p className="mb-4 text-muted">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
