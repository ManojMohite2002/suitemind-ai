import { parse } from "acorn";
import cards from "../server/library.json" with { type: "json" };
const costs = new Map(
  cards
    .filter((c) => c.units != null)
    .map((c) => [c.title.split("(")[0].toLowerCase(), c.units]),
);
const migrations = {
  nlapiLoadRecord: "record.load",
  nlapiSubmitRecord: "Record.save",
  nlapiGetContext: "runtime.getCurrentScript",
  nlapiLogExecution: "log",
  nlapiSearchRecord: "search.create",
  nlapiLookupField: "search.lookupFields",
};
export function inspectCalls(code) {
  const calls = [],
    legacy = [],
    modules = new Map(),
    records = new Set();
  const methods = new Map();
  let tree;
  try {
    tree = parse(code, { ecmaVersion: 2022, locations: true });
  } catch {
    return { invalid: true, calls, legacy };
  }
  function name(n) {
    return n?.type === "Identifier" ? n.name : n?.value;
  }
  function method(c) {
    const object = name(c?.object),
      prop = name(c?.property);
    if (!object || !prop) return "";
    return (
      (modules.get(object) ||
        (records.has(object) || /^(rec|newRecord|oldRecord)$/.test(object)
          ? "record"
          : object)) +
      "." +
      prop
    );
  }
  const walk = (node, loop = false) => {
    if (!node || typeof node !== "object") return;
    if (node.type === "CallExpression") {
      const id = node.callee.name,
        line = node.loc.start.line;
      if (id === "define") {
        const args = node.arguments.at(-1)?.params || [];
        const deps =
          node.arguments.find((x) => x.type === "ArrayExpression")?.elements ||
          [];
        deps.forEach((d, i) => {
          if (args[i]?.name && d?.value?.startsWith("N/"))
            modules.set(args[i].name, d.value.slice(2));
        });
      }
      if (Object.hasOwn(migrations, id))
        legacy.push({ line, id, target: migrations[id] });
      const key = method(node.callee),
        u = costs.get(key.toLowerCase());
      if (u !== undefined) {
        const category = methods.get(name(node.callee.object)) ?? typeFor(node);
        const values = Array.isArray(u)
          ? category === undefined
            ? u
            : [u[category]]
          : [u];
        calls.push({
          line,
          key,
          loop,
          min: Math.min(...values),
          max: Math.max(...values),
        });
      }
    }
    if (
      node.type === "VariableDeclarator" &&
      node.id.name &&
      /^record\.(?:load|create|copy|transform)$/.test(method(node.init?.callee))
    ) {
      records.add(node.id.name);
      const category = typeFor(node.init);
      if (category !== undefined) methods.set(node.id.name, category);
    }
    const repeats =
      loop ||
      /^(?:For|While|DoWhile)/.test(node.type) ||
      ["each", "map", "forEach", "reduce", "filter"].includes(
        node.callee?.property?.name,
      );
    for (const [key, value] of Object.entries(node))
      if (key !== "loc" && typeof value === "object") walk(value, repeats);
  };
  function typeFor(node) {
    const prop = node.arguments?.[0]?.properties?.find((x) =>
      ["type", "fromType"].includes(name(x.key)),
    );
    const val = String(name(prop?.value) || name(prop?.value?.property) || "")
      .toLowerCase()
      .replaceAll("_", "");
    if (/^customrecord/.test(val)) return 1;
    if (
      [
        "salesorder",
        "invoice",
        "purchaseorder",
        "vendorbill",
        "cashsale",
        "journalentry",
        "creditmemo",
      ].includes(val)
    )
      return 0;
    if (["customer", "vendor", "employee", "contact", "partner"].includes(val))
      return 2;
  }
  walk(tree);
  return {
    calls,
    legacy,
    min: calls.reduce((n, c) => n + c.min, 0),
    max: calls.reduce((n, c) => n + c.max, 0),
  };
}
