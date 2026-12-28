// Generate Blood RPC route constants and shared limits from @rakazo/contracts.
// Run via `pnpm sync` in BloodBot so contract renames fail at `blood check`.
import { writeFile } from "node:fs/promises";
import { appContract } from "@rakazo/contracts";

const paths: string[] = [];
function walk(node: object, prefix: string) {
  if ("~orpc" in node) {
    paths.push(prefix);
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    walk(value, prefix ? `${prefix}/${key}` : key);
  }
}
walk(appContract, "");
paths.sort();

function constName(route: string): string {
  const snake = route
    .replaceAll("/", "_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toUpperCase();
  return `RPC_${snake}`;
}

const outPath = process.argv[2];
if (!outPath) {
  throw new Error("Usage: tsx blood-bot-contracts.mts <output-file.blood>");
}

const seen = new Set<string>();
const lines = [
  "// Generated from @rakazo/contracts by packages/core/scripts/blood-bot-contracts.mts.",
  "// Do not edit by hand; run `pnpm sync` to regenerate.",
  "namespace bloodbot",
  "",
  `pub const CONTRACT_RPC_COUNT: u64 = ${paths.length}`,
  "",
];

for (const route of paths) {
  const name = constName(route);
  if (seen.has(name)) {
    throw new Error(`Duplicate Blood RPC constant ${name} for route ${route}`);
  }
  seen.add(name);
  lines.push(`pub const ${name}: str = ${JSON.stringify(route)}`);
}
lines.push("");

await writeFile(outPath, lines.join("\n"));
console.log(`Generated ${paths.length} Blood RPC route constants -> ${outPath}`);
