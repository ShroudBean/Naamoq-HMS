import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Keep the data key outside the SQLite file and all exported database copies.
// Existing installations migrate once, inside one SQLite transaction.
export function storage(db, dir) {
  const path = process.env.HMS_KEY_FILE || join(dir, "hotel.key");
  const encrypted = db
    .prepare(
      "SELECT version,data FROM changes WHERE data LIKE 'enc1:%' ORDER BY version DESC LIMIT 1",
    )
    .get();
  if (!existsSync(path)) {
    if (encrypted || process.env.HMS_KEY_FILE)
      throw Error(
        "Missing hotel key. Restore the matching key before opening the desk.",
      );
    writeFileSync(path, randomBytes(32), { flag: "wx", mode: 0o600 });
  }
  const key = readFileSync(path);
  if (key.length !== 32) throw Error("Incorrect hotel key file");
  const aad = (version) => Buffer.from("naamoq-hotel-snapshot:" + version);
  function seal(text, version) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(aad(version));
    const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
    return (
      "enc1:" +
      Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64")
    );
  }
  function open(row) {
    if (!row.data.startsWith("enc1:"))
      throw Error("Unexpected snapshot format");
    const bytes = Buffer.from(row.data.slice(5), "base64");
    const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
    cipher.setAAD(aad(row.version));
    cipher.setAuthTag(bytes.subarray(12, 28));
    const h = JSON.parse(
      Buffer.concat([
        cipher.update(bytes.subarray(28)),
        cipher.final(),
      ]).toString("utf8"),
    );
    if (h.version !== row.version) throw Error("Snapshot version mismatch");
    return h;
  }
  if (encrypted) open(encrypted);
  const legacy = db
    .prepare("SELECT version FROM changes WHERE data NOT LIKE 'enc1:%'")
    .all();
  if (legacy.length) {
    db.exec("PRAGMA secure_delete=ON; BEGIN IMMEDIATE");
    try {
      for (const { version } of legacy) {
        const { data } = db
          .prepare("SELECT data FROM changes WHERE version=?")
          .get(version);
        if (JSON.parse(data).version !== version)
          throw Error("Invalid legacy data");
        db.prepare("UPDATE changes SET data=? WHERE version=?").run(
          seal(data, version),
          version,
        );
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  }
  return { seal, open };
}
