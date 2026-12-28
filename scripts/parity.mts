import { globSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { appContract } from "./packages/contracts/src/rpc/app-contract.ts";

const paths: string[] = [];
function walk(node: object, prefix: string) {
	if ("~orpc" in node) {
		paths.push(prefix);
		return;
	}
	for (const [key, value] of Object.entries(node))
		walk(value, prefix ? prefix + "/" + key : key);
}
walk(appContract, "");
const dir = "apps/blood-bot";
const source = readdirSync(dir)
	.filter((f) => f.endsWith(".blood") && !f.includes("test"))
	.map((f) => readFileSync(dir + "/" + f, "utf8"))
	.join("\n");
const missing = paths.filter((path) => !source.includes('"' + path + '"'));
if (!paths.length || missing.length === paths.length)
	throw Error("No contract paths matched");
// Electron hosts the web renderer. Keep the source locations so a developer
// can inspect the intent and any platform limits before porting a call.
const contracts = new Set(paths);
const sites = new Map<string, string[]>();
for (const file of globSync("apps/web/src/**/*.{ts,tsx}").sort()) {
	if (
		/(?:\.(?:spec|test|stories|d)\.tsx?$|\/(?:__tests__|__mocks__|test|fixtures)\/)/.test(
			file,
		)
	)
		continue;
	const code = readFileSync(file, "utf8");
	for (const match of code.matchAll(/\b(?:rpc|client)((?:\.\w+)+)\s*\(/g)) {
		const route = match[1].slice(1).replaceAll(".", "/");
		if (!contracts.has(route)) continue;
		const line = code.slice(0, match.index).split("\n").length;
		const refs = sites.get(route) ?? [];
		refs.push(file + ":" + line);
		sites.set(route, refs);
	}
}
if (!sites.size) throw Error("Cannot find Electron renderer RPC calls");
const candidates = missing.filter((path) => sites.has(path)).sort();
const rows = candidates.map(
	(path) => "- " + path + " — " + sites.get(path)?.join(", "),
);
writeFileSync(
	"test-report/electron-gaps.md",
	[
		"# Electron calls to review in BloodBot",
		"",
		"Direct rpc and client calls in the web renderer without a matching literal in Blood source. Aliases, dynamic calls and shared helpers require manual review.",
		"",
		...rows,
		"",
	].join("\n"),
);
console.log(
	candidates.length,
	"candidate gaps across",
	sites.size,
	"direct renderer routes. See test-report/electron-gaps.md.",
);
writeFileSync(
	"test-report/routes.json",
	JSON.stringify(
		{ paths, missing, rendererCalls: Object.fromEntries(sites), candidates },
		null,
		2,
	),
);
console.log(
	paths.length - missing.length,
	"of",
	paths.length,
	"RPC paths mentioned literally. See test-report/routes.json for candidates to review. Dynamic calls can be missed.",
);
