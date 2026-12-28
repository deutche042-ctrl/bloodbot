import { readFileSync } from "node:fs";
import { CartItemSchema } from "@rakazo/contracts";
import { handOffCart } from "../src/products/cart-checkout.ts";

async function prepare() {
	const { fresh, shown, draft, mention, members } = JSON.parse(
		readFileSync(0, "utf8"),
	);
	const items = CartItemSchema.array().max(50).parse(fresh);
	const selected = members?.find(
		(member: { botId: string }) => member.botId === mention,
	);
	if (members?.length && !selected) return null;
	const append = (offer?: string) =>
		offer ? (draft.trim() ? draft.trimEnd() + " " + offer : offer) : draft;
	let text = "";
	const only = await handOffCart(
		shown,
		async ({ botId }) => {
			if (botId !== selected?.botId) throw Error("Recipient changed");
			return items;
		},
		() => ({
			members: members?.length ? members : undefined,
			snapshot: (offer) => ({
				promptText: append(offer),
				mentions: selected
					? [{ kind: "bot", id: selected.botId, name: selected.name }]
					: [],
			}),
			append: (offer) => {
				text = append(offer);
			},
		}),
	);
	return { text, only };
}
prepare()
	.then((result) => process.stdout.write(JSON.stringify(result)))
	.catch(() => process.stdout.write("null"));
