import {
	existsSync,
	globSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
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
paths.sort();

const dir = "apps/blood-bot";
const fileContents = new Map<string, string>();
for (const f of readdirSync(dir)) {
	if (f.endsWith(".blood") && !f.includes("test") && f !== "rpc_routes.blood") {
		fileContents.set(f, readFileSync(dir + "/" + f, "utf8"));
	}
}
const source = [...fileContents.values()].join("\n");

// Parse generated RPC_* constants so any usage of `RPC_FOO_BAR` counts as covered.
const constToRoute = new Map<string, string>();
const routesFile = dir + "/rpc_routes.blood";
if (existsSync(routesFile)) {
	for (const m of readFileSync(routesFile, "utf8").matchAll(
		/^pub const (RPC_[A-Z0-9_]+): str = "([^"]+)"/gm,
	)) {
		constToRoute.set(m[1], m[2]);
	}
}

const covered = new Set<string>();
for (const path of paths) {
	if (source.includes('"' + path + '"')) covered.add(path);
}
for (const [name, route] of constToRoute) {
	if (new RegExp(`\\b${name}\\b`).test(source)) covered.add(route);
}

// Verified dynamic route interpolations already present in BloodBot. Each entry
// asserts its exact source pattern is still present so it cannot go stale.
const dynamicChecks: Array<{
	file: string;
	pattern: RegExp;
	routes: string[];
}> = [
	{
		file: "organize.blood",
		pattern: /"\/rpc\/\$path\/create"/,
		routes: ["groups/create", "botSections/create", "spaces/create"],
	},
	{
		file: "chat_menu.blood",
		pattern: /"\$kind\/archive"/,
		routes: ["bots/archive", "groups/archive"],
	},
	{
		file: "chat_menu.blood",
		pattern: /"\$kind\/duplicate"/,
		routes: ["bots/duplicate", "groups/duplicate"],
	},
	{
		file: "chat_menu.blood",
		pattern: /"\$kind\/restore"/,
		routes: ["bots/restore", "groups/restore"],
	},
	{
		file: "meetings.blood",
		pattern: /"\$route\/\$op"/,
		routes: [
			"meetings/list",
			"meetings/join",
			"meetings/leave",
			"meetings/transcript",
			"meetings/shareTranscript",
			"meetings/deleteTranscript",
			"meetingCalendar/upcoming",
			"meetingCalendar/autoJoin",
			"meetingCalendar/disconnect",
			"meetingCalendar/select",
			"meetingCalendar/skip",
			"meetingCalendar/removeSeries",
		],
	},
	{
		file: "voice_settings.blood",
		pattern: /"voice\/\$operation"/,
		routes: [
			"voice/catalog",
			"voice/credentials",
			"voice/status",
			"voice/connect",
			"voice/disconnect",
			"voice/setVoice",
			"voice/setSpeechModel",
			"voice/setRealtimeModel",
		],
	},
	{
		file: "settings_people.blood",
		pattern: /"\$base\/members\/remove"/,
		routes: ["spaces/members/remove", "organizations/members/remove"],
	},
];

for (const check of dynamicChecks) {
	const text = fileContents.get(check.file) ?? "";
	if (check.pattern.test(text)) {
		for (const route of check.routes) covered.add(route);
	}
}

const missing = paths.filter((path) => !covered.has(path));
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
const byGroup = new Map<string, string[]>();
for (const route of candidates) {
	const group = route.split("/")[0];
	const list = byGroup.get(group) ?? [];
	list.push(route);
	byGroup.set(group, list);
}

const sections: string[] = [
	"# Electron calls to review in BloodBot",
	"",
	`Covered ${covered.size} of ${paths.length} contract RPC paths (${sites.size - candidates.length} of ${sites.size} direct Electron renderer routes).`,
	"",
	"Direct rpc and client calls in the web renderer without a matching call in BloodBot source.",
	"",
];
for (const [group, routes] of [...byGroup.entries()].sort((a, b) =>
	a[0].localeCompare(b[0]),
)) {
	sections.push(`## ${group} (${routes.length})`, "");
	for (const route of routes) {
		sections.push(`- ${route} — ${sites.get(route)?.join(", ")}`);
	}
	sections.push("");
}

writeFileSync("test-report/electron-gaps.md", sections.join("\n"));
writeFileSync(
	"test-report/routes.json",
	JSON.stringify(
		{
			paths,
			covered: [...covered].sort(),
			missing,
			rendererCalls: Object.fromEntries(sites),
			candidates,
			byGroup: Object.fromEntries(byGroup),
		},
		null,
		2,
	),
);
console.log(
	candidates.length,
	"candidate gaps across",
	sites.size,
	"direct renderer routes (" +
		covered.size +
		"/" +
		paths.length +
		" total contract RPCs). See test-report/electron-gaps.md.",
);
