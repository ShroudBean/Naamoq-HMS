import type { Hotel, Product } from "./model";
// Parse exportToCSV rows including quoted commas, escaped quotes and multiline details.
function rows(text: string) {
  const result: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === "," || c === "\n" || c === "\r") {
      row.push(cell.trim());
      cell = "";
      if (c !== ",") {
        if (row.some(Boolean)) result.push(row);
        row = [];
      }
      if (row.length > 100 || result.length > 10001) throw Error("badCsv");
    } else cell += c;
  }
  if (quoted) throw Error("badCsv");
  row.push(cell.trim());
  if (row.some(Boolean)) result.push(row);
  return result;
}
export function parseProducts(text: string) {
  const [cols, ...lines] = rows(text.replace(/^\ufeff/, ""));
  if (
    !cols ||
    !lines.length ||
    !["id", "name", "stockLeft", "finalPrice"].every((k) => cols.includes(k))
  )
    throw Error("badCsv");
  return lines.map((r) => {
    const value = (k: string) => r[cols.indexOf(k)] || "";
    const id = value("id"),
      sku = value("sku"),
      name = value("name"),
      price = Number(value("finalPrice")),
      stockLeft = Number(value("stockLeft"));
    if (
      r.length !== cols.length ||
      !id ||
      !name ||
      name.length > 120 ||
      sku.length > 100 ||
      id.length > 150 ||
      !Number.isSafeInteger(price) ||
      price <= 0 ||
      price > 1e7 ||
      !value("stockLeft") ||
      !Number.isSafeInteger(stockLeft) ||
      stockLeft < 0 ||
      stockLeft > 1e7
    )
      throw Error("badCsv");
    return { id: "naamoq:" + id, name, sku, price, stockLeft };
  });
}
export type Entry = ReturnType<typeof parseProducts>[number];
export function unique(stock: Product[], items: Entry[]) {
  const ids = new Set(stock.map((p) => p.id)),
    codes = new Set(stock.map((p) => p.sku?.toLowerCase()).filter(Boolean));
  return items.filter((p) => {
    const code = p.sku.toLowerCase();
    if (ids.has(p.id) || (code && codes.has(code))) return false;
    ids.add(p.id);
    if (code) codes.add(code);
    return true;
  });
}
export function insert(h: Hotel, items: Entry[]) {
  if (!items.length || unique(h.stock, items).length !== items.length)
    throw Error("duplicate");
  for (const item of items)
    h.stock.push({
      ...item,
      stockSold: 0,
      updatedAt: Date.now(),
      reorderLevel: 5,
      status:
        item.stockLeft <= 0
          ? "Out of Stock"
          : item.stockLeft <= 5
            ? "Low Stock"
            : "In Stock",
    });
}
