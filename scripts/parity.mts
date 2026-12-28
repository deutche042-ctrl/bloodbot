import { appContract } from "./packages/contracts/src/rpc/app-contract.ts";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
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
writeFileSync(
	"test-report/routes.json",
	JSON.stringify({ paths, missing }, null, 2),
);
console.log(
	paths.length - missing.length,
	"of",
	paths.length,
	"RPC paths mentioned literally. See test-report/routes.json for candidates to review. Dynamic calls can be missed.",
);
