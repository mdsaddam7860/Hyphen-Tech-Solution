import { processDueOutboxJobs } from "../src/server/leads/outbox";

async function main() {
  const limit = Math.min(100, Math.max(1, Number(process.env.OUTBOX_WORKER_MAX_BATCH || 20) || 20));
  const res = await processDueOutboxJobs(limit);
  console.log(JSON.stringify({ ok: true, ...res }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
