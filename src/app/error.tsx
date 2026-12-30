"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap section flex flex-col items-start gap-4" role="alert">
      <h1>Something went wrong</h1>
      <p>Try again. If it keeps happening, email <a href="mailto:info@hyphentechsolution.com">info@hyphentechsolution.com</a>.</p>
      <button type="button" className="btn btn-primary" onClick={reset}>Try again</button>
    </div>
  );
}
