import type { Block } from "@/content/types";
import { FaqList } from "./faq";

function Flow({ steps }: { steps: string[] }) {
  return (
    <ol className="flex flex-col gap-2 font-mono text-sm lg:flex-row lg:items-stretch">
      {steps.map((s, i) => (
        <li key={s} className="flex flex-1 flex-col gap-1 rounded border border-line-strong bg-white p-3">
          <span className="text-teal">{String(i + 1).padStart(2, "0")}</span>
          {s}
        </li>
      ))}
    </ol>
  );
}

function body(block: Block) {
  switch (block.type) {
    case "text":
      return <div className="flex max-w-[70ch] flex-col gap-3">{block.body.map((p) => <p key={p}>{p}</p>)}</div>;
    case "list":
      return (
        <ul className="grid gap-x-8 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))]">
          {block.items.map((i) => (
            <li key={i.title} className="border-t border-line py-4"><h3 className="text-lg">{i.title}</h3><p className="text-muted">{i.text}</p></li>
          ))}
        </ul>
      );
    case "steps":
      return (
        <ol className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))]">
          {block.items.map((s, i) => (
            <li key={s.title} className="border-t-2 border-ink-900 pt-4">
              <span className="font-mono text-sm text-teal">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="my-2 text-xl">{s.title}</h3>
              <p className="text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      );
    case "flow":
      return <Flow steps={block.steps} />;
    case "table":
      return (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={block.heading}>
          <table className="w-full min-w-[32rem] border-collapse text-left text-[0.9375rem]">
            <thead><tr>{block.columns.map((c) => <th key={c} scope="col" className="border-b-2 border-line-strong p-3">{c}</th>)}</tr></thead>
            <tbody>{block.rows.map((r) => <tr key={r.join("|")}>{r.map((cell, i) => <td key={i} className="border-b border-line p-3 align-top">{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case "faq":
      return <div className="max-w-[800px]"><FaqList items={block.items} /></div>;
  }
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, i) => (
    <section key={block.heading} id={block.id} className={`scroll-mt-20 py-12 ${i % 2 ? "bg-paper" : ""}`}>
      <div className="wrap flex flex-col gap-6">
        <h2 className="text-[1.75rem]">{block.heading}</h2>
        {"intro" in block && block.intro ? <p className="text-muted">{block.intro}</p> : null}
        {body(block)}
      </div>
    </section>
  ));
}
