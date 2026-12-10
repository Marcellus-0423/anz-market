import type { Product } from "./market";

const units = {
  g: ["g", 1], gr: ["g", 1], gramm: ["g", 1], dkg: ["g", 10], kg: ["g", 1000],
  ml: ["ml", 1], cl: ["ml", 10], dl: ["ml", 100], l: ["ml", 1000], liter: ["ml", 1000],
} as const;

const metricPack = /(?:(\d+)\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\s*(gramm|gr|dkg|kg|g|ml|cl|dl|liter|l)(?:\s*[x×*]\s*(\d+)(?:\s*(?:db|pcs))?)?(?![\p{L}\d])/giu;
const piecePack = /(?:^|[\s.(])(\d+)\s*(?:db|pcs)(?:-os|-es)?(?!\p{L})\)?/iu;

// Capacities of empty containers and specifications of hardware are not net contents.
const contentsCategories = new Set<Product["category"]>([
  "produce", "bakery", "dairy", "pantry", "snacks", "drinks", "coffee", "alcohol",
  "care", "oral", "beauty", "cleaning", "fragrance", "baby", "health", "pet", "paper",
]);
const emptyContainer = /(?:pohár|pohar)\b|szemetes|kukazsák|hűtőtasak|mélyhűtőzacskó/iu;

function tidyName(text: string) {
  // The inventory often uses periods between words. Keep decimals and model numbers.
  return text.replace(/(\p{L}{2,})\.(?=[\p{L}\d])/gu, "$1 ")
    .replace(/\s*\.\s+|\s+\.\s*/gu, " ").replace(/\s+/gu, " ").trim();
}

function readMetricPack(text: string) {
  // In a label like "2in1.250ml", the first 1 belongs to the product name.
  const label = text.replace(/(\din1)\.(?=\d)/giu, "$1 ");
  const [pack, otherPack] = label.matchAll(metricPack);
  if (!pack || otherPack || (pack[1] && pack[4])) return;
  const before = label.slice(0, pack.index);
  const after = label.slice(pack.index + pack[0].length);
  // Mixed packs and ranges need an explicit net quantity.
  if (/\d\s*[-–/+×*x]\s*$/iu.test(before) || /^\s*[/×*x+–-]\s*\d/iu.test(after)) return;
  const [unit, scale] = units[pack[3].toLowerCase() as keyof typeof units];
  const count = Number(pack[1] ?? pack[4] ?? 1);
  const amount = Number(pack[2].replace(",", ".")) * scale * count;
  if (!Number.isFinite(amount) || amount <= 0) return;
  return {
    size: { amount, unit, ...(count > 1 ? { count } : {}) },
    remainder: (before.replace(/[\s.(]+$/u, "") + " " + after.replace(/^[\s.)]+/u, "")).trim(),
  };
}

export function readCatalogPack(product: Product): Product {
  const { name, packaging } = product;
  const hasNetContents = product.size || (contentsCategories.has(product.category) && !emptyContainer.test(name));
  const namedPack = hasNetContents ? readMetricPack(name) : undefined;
  const labeledPack = hasNetContents && packaging !== "1 đơn vị" ? readMetricPack(packaging) : undefined;
  const size = product.size ?? labeledPack?.size ?? namedPack?.size;
  let displayName = namedPack?.remainder || name;
  let packLabel = labeledPack ? labeledPack.remainder || "1 đơn vị" : packaging;
  if (!size) {
    const pieces = name.match(piecePack);
    if (pieces && Number(pieces[1]) > 0) {
      if (packaging === "1 đơn vị") packLabel = Number(pieces[1]) + " cái";
      if (packLabel === Number(pieces[1]) + " cái") displayName = name.replace(pieces[0], " ").trim() || name;
    }
  }
  return { ...product, displayName: product.displayName ?? tidyName(displayName), size, packaging: packLabel };
}
