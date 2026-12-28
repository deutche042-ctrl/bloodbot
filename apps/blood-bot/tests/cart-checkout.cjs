const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");

const item = { title: "Tent", href: "https://shop.example/tent", images: [] };
const entry = { entryId: "a", messageId: "m", index: 0, item };
const request = {
	fresh: [
		entry,
		{ ...entry, entryId: "new", index: 1, item: { ...item, title: "Other" } },
	],
	shown: ["a", "removed"],
	draft: "For the hike",
	members: [],
	mention: "",
};
function prepare(overrides) {
	return JSON.parse(
		execFileSync(process.execPath, ["--permission", process.argv[2]], {
			input: JSON.stringify({ ...request, ...overrides }),
			encoding: "utf8",
		}),
	);
}

const result = prepare({});
assert.deepEqual(result.only, ["a"]);
assert(result.text.startsWith("For the hike <product_listing>"));
assert(!result.text.includes("Other"));
const members = [{ botId: "guide", name: "Guide" }];
assert.equal(prepare({ members }), null);
assert.deepEqual(prepare({ members, mention: "guide" }).only, ["a"]);
assert.equal(prepare({ draft: "x".repeat(200000) }), null);
assert.deepEqual(prepare({ fresh: [] }), { text: "", only: [] });
