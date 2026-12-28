import {authorize} from "./staffDesk"
import { useState } from "react";
import { downloadTableCSV } from "./naamoq/csv";
import type { Tools } from "./operations";
import { parseProducts, unique, insert, type Entry } from "./products";
export function Inventory({ h, t, d, day, money, save, busy }: Tools) {
  const [preview, set] = useState<Entry[]>([]),
    [bad, error] = useState(false),
    [selected, select] = useState<Set<string>>(new Set());
  const list = unique(h.stock, preview);
  return (
    <article className="pad inventory">
      <div className="title">
        <b>Naamoq Inventory</b>
        <button
          onClick={async() => await authorize("inventory",h.version)&&downloadTableCSV(
              "hotel-stock-" + day + ".csv",
              ["id", "sku", "name", "stockLeft", "stockSold"],
              h.stock.map((p) => [
                p.id.replace(/^naamoq:/, ""),
                p.sku,
                p.name || t(p.id),
                p.stockLeft,
                p.stockSold,
              ]),
            )
          }
        >
          {t("stock")} CSV ↓
        </button>
      </div>
      <details>
        <summary>{t("newProduct")}</summary>
        <form
          className="actions"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form),
              name = String(f.get("item")).trim(),
              sku = String(f.get("sku")).trim(),
              price = Number(f.get("price")),
              stockLeft = Number(f.get("stock"));
            if (!name || !sku) return;
            save(
              (a) =>
                insert(a, [
                  {
                    id: "custom:" + crypto.randomUUID(),
                    name,
                    sku,
                    price,
                    stockLeft,
                  },
                ]),
              () => form.reset(),
            );
          }}
        >
          <label>
            {t("item")}
            <input name="item" maxLength={90} required />
          </label>
          <label>
            SKU
            <input name="sku" maxLength={50} required />
          </label>
          <label>
            {t("price")}
            <input name="price" type="number" min="1" max="10000000" required />
          </label>
          <label>
            {t("units")}
            <input name="stock" type="number" required min="0" max="10000000" />
          </label>
          <button className="primary" disabled={busy}>
            {t("save")}
          </button>
        </form>
      </details>
      <details>
        <summary>{t("import")}</summary>
        <p>{t("instructions")}</p>
        <input
          type="file"
          accept=".csv"
          aria-label="Naamoq CSV"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            error(false);
            set([]);
            select(new Set());
            try {
              if (file.size > 5 * 1024 * 1024) throw Error();
              set(parseProducts(await file.text()));
            } catch {
              error(true);
            }
          }}
        />
        {bad && <p role="alert">{t("badCsv")}</p>}
        {preview.length > 0 && (
          <>
            <p>
              {t("skipped")} {d(preview.length - list.length)}
            </p>
            <div className="actions">
              <button onClick={() => select(new Set(list.map((p) => p.id)))}>
                {t("selectAll")}
              </button>
              <button onClick={() => select(new Set())}>{t("clear")}</button>
              <button
                className="primary"
                disabled={!selected.size || busy}
                onClick={() =>
                  save(
                    (a) =>
                      insert(
                        a,
                        list.filter((p) => selected.has(p.id)),
                      ),
                    () => {
                      set([]);
                      select(new Set());
                    },
                  )
                }
              >
                {t("import")} · {d(selected.size)}
              </button>
            </div>
            <div className="scroll">
              {list.map((p) => (
                <label className="check" key={p.id}>
                  <input
                    type="checkbox"
                    checked={selected.has(p.id)}
                    onChange={(e) => {
                      const items = new Set(selected);
                      if (e.target.checked) items.add(p.id);
                      else items.delete(p.id);
                      select(items);
                    }}
                  />
                  {p.sku} · {p.name} · {money(p.price)} × {d(p.stockLeft)}
                </label>
              ))}
            </div>
          </>
        )}
      </details>
    </article>
  );
}
