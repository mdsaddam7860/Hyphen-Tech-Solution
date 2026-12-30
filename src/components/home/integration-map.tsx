const box = "rounded border border-ink-700 px-1.5 py-3 text-center";

function Connector({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 text-cyan">
      <span aria-hidden="true" className="h-4 w-0.5 bg-cyan" />
      <span>{label}</span>
    </div>
  );
}

/** Product names appear only for approved platforms; otherwise the generic system type. */
export function IntegrationMap({ show }: { show: (id: string) => boolean }) {
  const crm = show("hubspot") ? "HubSpot" : "CRM";
  const erp = show("netsuite") ? "NetSuite" : "ERP";
  const field = show("servicem8") ? "ServiceM8" : "Field app";
  return (
    <figure aria-label="Sources to sync layer to destinations: example integrations" className="flex min-w-0 flex-col gap-3 rounded-lg border border-ink-700 bg-ink-800 p-4 font-mono text-sm sm:p-6">
      <p className="text-on-dark">Sources</p>
      <ul className="grid grid-cols-3 gap-2"><li className={box}>{crm} deals</li><li className={box}>{field} jobs</li><li className={box}>Lead emails</li></ul>
      <Connector label="into" />
      <div className="flex flex-col gap-3 rounded-lg border-2 border-cyan p-4">
        <p className="text-cyan">Sync layer</p>
        <ul className="grid grid-cols-2 gap-2">{["Validate", "Deduplicate", "Retry", "Log"].map((s) => <li key={s} className="rounded bg-ink-900 px-2.5 py-2">{s}</li>)}</ul>
      </div>
      <Connector label="out to" />
      <p className="text-on-dark">Destinations</p>
      <ul className="grid grid-cols-2 gap-2"><li className={box}>{erp} invoices</li><li className={box}>{crm} records</li></ul>
      <figcaption className="border-t border-ink-700 pt-3 text-[0.8125rem] text-on-dark">
        An example only.<br />{crm} to {erp}: one way.<br />{field} and {crm}: both ways.<br />Lead emails to {crm}: one way.
      </figcaption>
    </figure>
  );
}
