const paths: Record<string, string> = {
  integrate: "M8 7H6a5 5 0 0 0 0 10h2M16 7h2a5 5 0 0 1 0 10h-2M8 12h8",
  websites: "M3 5h18v14H3zM3 9h18M6 7h.01",
  marketing: "M4 10v4h4l8 5V5L8 10H4zM19 9a4 4 0 0 1 0 6",
  ecommerce: "M6 8h12l1 12H5L6 8zM9 8V6a3 3 0 0 1 6 0v2",
};

/** Decorative: the heading next to it carries the meaning. */
export function CategoryIcon({ id }: { id: string }) {
  const d = paths[id] ?? paths.integrate!;
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="size-8 shrink-0 text-teal" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
