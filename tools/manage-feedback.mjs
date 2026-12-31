import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const [action = "list", id, status] = process.argv.slice(2);
const db = "suitemind-beta-feedback";
const where = /^[1-9]\d{0,11}$/.test(id || "") ? " WHERE id=" + id : null;
let sql;
if (action === "list")
  sql =
    "SELECT id,created,feature,category,rating,status FROM feedback ORDER BY id DESC LIMIT 100";
if (action === "view" && where)
  sql =
    "SELECT id,created,updated,feature,category,rating,status,comment,question,answer FROM feedback" +
    where;
if (
  action === "set" &&
  where &&
  ["open", "reviewing", "resolved", "closed"].includes(status)
)
  sql =
    "UPDATE feedback SET updated=CURRENT_TIMESTAMP,status='" +
    status +
    "'" +
    where +
    " RETURNING id,status";
if (!sql)
  throw Error("Use list, view ID or set ID open|reviewing|resolved|closed");
const run = spawnSync(
  process.execPath,
  [
    fileURLToPath(
      new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url),
    ),
    "d1",
    "execute",
    db,
    "--remote",
    "--command",
    sql,
    "--json",
  ],
  { stdio: "inherit" },
);
process.exitCode = run.status ?? 1;
