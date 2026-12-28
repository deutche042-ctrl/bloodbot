import { readFileSync } from "node:fs";
import { ProductsBlock } from "@rakazo/contracts";
import { productRestockCard } from "@rakazo/core";
import {
  flatProductText,
  productLinkHref,
  productPhotos,
  productStoreName,
} from "@rakazo/core/thread-cards";
import { productBuyText } from "../src/products/product-buy.prompt.ts";
import { restockNotifyText } from "../src/restock-notify.ts";

function project(value: unknown) {
  const parsed = ProductsBlock.safeParse(value);
  if (!parsed.success) return [];
  return parsed.data.items.flatMap((item) => {
    const title = flatProductText(item.title);
    if (!title) return [];
    const stock = productRestockCard(item);
    const order = productLinkHref(item.orderHref);
    const detail = [
      flatProductText(productStoreName(item)),
      flatProductText(item.variant),
      flatProductText(item.badge),
      stock.outOfStockBadge ? "Out of stock" : undefined,
    ]
      .filter(Boolean)
      .join(" · ");
    const reviews = [
      item.rating === undefined ? undefined : `★ ${item.rating}`,
      item.reviews === undefined
        ? undefined
        : `${item.reviews} ${item.reviews === 1 ? "review" : "reviews"}`,
    ]
      .filter(Boolean)
      .join(" · ");
    return [
      {
        title,
        detail,
        reviews,
        price: flatProductText(item.price),
        href: productLinkHref(item.href),
        order,
        photos: [...new Set(productPhotos(item))],
        draft: order ? undefined : stock.watchUrl ? restockNotifyText(item) : productBuyText(item),
        action: stock.soldOut ? "Notify me" : item.isHotel ? "Book" : "Buy",
      },
    ];
  });
}
try {
  const input: Record<string, unknown> = JSON.parse(readFileSync(0, "utf8"));
  process.stdout.write(
    JSON.stringify(
      Object.fromEntries(Object.entries(input).map(([id, block]) => [id, project(block)])),
    ),
  );
} catch {
  process.stdout.write("null");
}
