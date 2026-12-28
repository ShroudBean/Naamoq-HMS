import {authorize} from "./staffDesk"
import { reviewGuest } from "./model";
import { useState } from "react";
import { period } from "./model";
import {
  getNepaliDate,
  bsToAd,
  formatLocalYmd,
  parseLocalDateTimestamp,
} from "./naamoq/nepaliDate";
import { downloadTableCSV } from "./naamoq/csv";
import type { Tools } from "./operations";
export function PeriodReport({ h, day, t, money, d }: Tools) {
  const [from, F] = useState(day.slice(0, 8) + "01"),
    [to, T] = useState(day);
  const data = period(h, from, to, day);
  const heads = [
    "from",
    "to",
    "guest",
    "arrival",
    "departure",
    "guestNights",
    "roomNights",
    "paid",
    "costs",
  ].map(t);
  function month() {
    const now = getNepaliDate(new Date(parseLocalDateTimestamp(day)));
    F(formatLocalYmd(bsToAd(now.year, now.month, 1)));
    T(day);
  }
  return (
    <article className="pad period">
      <div className="title">
        <h2>
          {t("period")} · {h.property}
        </h2>
        <button onClick={month}>{t("bsMonth")}</button>
      </div>
      <div className="actions">
        <label>
          {t("periodStart")} AD
          <input
            type="date"
            value={from}
            max={day}
            onChange={(e) => F(e.target.value)}
          />
        </label>
        <label>
          {t("to")} AD
          <input
            type="date"
            value={to}
            max={day}
            onChange={(e) => T(e.target.value)}
          />
        </label>
        {data && (
          <button
            onClick={async() => await authorize("period",h.version)&&downloadTableCSV(
                "hotel-" + from + "-" + to + ".csv",
                [t("periodStart"), ...heads.slice(1)],
                [
                  ...data.rows.map((r) => [
                    from,
                    to,
                    t(r.group),
                    r.arrivals,
                    r.departures,
                    r.nights,
                    "",
                    "",
                    "",
                  ]),
                  [
                    from,
                    to,
                    t("amount"),
                    ...(["arrivals", "departures", "nights"] as const).map(
                      (k) => data.rows.reduce((n, r) => n + r[k], 0),
                    ),
                    data.roomNights,
                    data.receipts,
                    data.costs,
                  ],
                ],
              )
            }
          >
            CSV ↓
          </button>
        )}
      </div>
      {data ? (
        <>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {heads.slice(2, 6).map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.group}>
                    <td>{t(r.group)}</td>
                    <td>{d(r.arrivals)}</td>
                    <td>{d(r.departures)}</td>
                    <td>{d(r.nights)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="totals">
            <div>
              {t("roomNights")}
              <b>{d(data.roomNights)}</b>
            </div>
            <div>
              {t("paid")}
              <b>{money(data.receipts)}</b>
            </div>
            <div>
              {t("costs")}
              <b>{money(data.costs)}</b>
            </div>
          </div>
          <small>{t("nightRule")}</small>
        </>
      ) : (
        <p role="alert">{t("invalid")}</p>
      )}
    </article>
  );
}
export function ForeignReview({ h, t, save, busy }: Tools) {
  const people = h.stays
    .filter((s) => s.time)
    .flatMap((s) => s.people.filter((g) => g.foreign).map((g) => ({ s, g })));
  return (
    <>
      <h2>{t("review")}</h2>
      <article>
        <p>
          {t("manualReview")} ·{" "}
          <a
            target="_blank"
            rel="noreferrer"
            href="https://nepaliport-new.immigration.gov.np"
          >
            NepaliPort ↗
          </a>
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {["room", "guest", "arrival", "departure"].map((k) => (
                  <th key={k}>{t(k)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {people.map(({ s, g }) => (
                <tr key={g.sn}>
                  <td>{s.room}</td>
                  <td>{g.name}</td>
                  {(["arrival", "departure"] as const).map((k) => (
                    <td key={k}>
                      {k === "arrival" || s.status === "out" ? (
                        <>
                          <small>{k === "arrival" ? s.start : s.end}</small>
                          <button
                            disabled={busy}
                            onClick={() =>
                              save((a) => {
                                reviewGuest(a, s.id, g.sn!, k);
                              })
                            }
                          >
                            {g[k] ? t("reviewed") + " ✓" : t("pending")}
                          </button>
                          {g[k] && (
                            <small>
                              {new Date(g[k]!).toLocaleString("en-GB", {
                                timeZone: "Asia/Kathmandu",
                              })}
                            </small>
                          )}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </>
  );
}
