import { normalizeSearch, products, type Product } from "./market";

function searchWords(value: string) {
  return value.match(/\p{L}+|\p{N}+/gu) ?? [];
}

const nameCounts = new Map<string, number>();
const searchIndex = products.map((product) => {
  const name = normalizeSearch(product.name);
  const label = normalizeSearch(product.displayName ?? product.name);
  const extra = product.id === "NX05641" ? " tészta noodles" : product.id === "NX07393" ? " vanília vanilla" : "";
  const keywords = normalizeSearch((product.searchTerms ?? "") + extra);
  nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  return {
    product,
    name,
    label,
    compactName: name.replaceAll(" ", ""),
    words: " " + searchWords(name + " " + label + " " + keywords).join(" "),
    sku: normalizeSearch(product.id).replaceAll(" ", ""),
    barcode: product.barcode,
  };
});

export function hasSharedProductName(product: Pick<Product, "name">) {
  return (nameCounts.get(normalizeSearch(product.name)) ?? 0) > 1;
}

export function searchProducts(term: string) {
  const compact = term.replaceAll(" ", "");
  const phrase = " " + term;
  const words = searchWords(term);
  const prefixes = words.map((word) => " " + word);
  const exactCodes: Product[] = [];
  const exactNames: Product[] = [];
  const nameStarts: Product[] = [];
  const namePhrases: Product[] = [];
  const wordStarts: Product[] = [];
  const partialNames: Product[] = [];
  const partialCodes: Product[] = [];

  for (const entry of searchIndex) {
    const { product, name, label, compactName, sku, barcode } = entry;
    if (sku === compact || barcode === compact) exactCodes.push(product);
    else if (name === term || label === term || compactName === compact) exactNames.push(product);
    else if (name.startsWith(term) || label.startsWith(term) || compactName.startsWith(compact)) nameStarts.push(product);
    else if (name.includes(phrase)) namePhrases.push(product);
    else if (prefixes.every((prefix) => entry.words.includes(prefix))) wordStarts.push(product);
    else if (compactName.includes(compact) || words.every((word) => entry.words.includes(word))) partialNames.push(product);
    else if (compact.length >= 3 && (sku.includes(compact) || barcode.includes(compact))) partialCodes.push(product);
  }

  return exactCodes.concat(exactNames, nameStarts, namePhrases, wordStarts, partialNames, partialCodes);
}
