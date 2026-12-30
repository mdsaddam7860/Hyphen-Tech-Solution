import type { Metadata } from "next";
import Link from "next/link";
import { getEntries } from "@/lib/content";

export const metadata: Metadata = { title: "Page not found" };

export default async function NotFound() {
  const services = await getEntries("service").catch(() => []);
  return (
    <div className="wrap section flex flex-col gap-4">
      <h1>Page not found</h1>
      <p>The address may be wrong or the page may have moved. These are the main services:</p>
      <ul>{services.map((s) => <li key={s.path}><Link className="tap" href={s.path}>{s.label}</Link></li>)}</ul>
      <p><Link className="btn btn-primary" href="/contact">Contact us</Link></p>
    </div>
  );
}
