import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
if (!args.length) {
  console.error("Usage: node scripts/run-tsx.mjs <script.ts> [...args]");
  process.exit(1);
}
const envArgs = [];
if (existsSync(".env.local") && !process.env.DATABASE_URL) envArgs.push("--env-file=.env.local");
else if (existsSync(".env") && !process.env.DATABASE_URL) envArgs.push("--env-file=.env");

const result = spawnSync(
  process.execPath,
  ["--conditions=react-server", "--import", "tsx", ...envArgs, ...args],
  { stdio: "inherit", env: process.env, cwd: path.resolve(".") }
);
process.exit(result.status ?? 1);
