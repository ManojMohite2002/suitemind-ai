import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export async function inspectSchema(account, token, record, send = fetch) {
  if (!/^[a-z0-9]+[_-]sb[1-9][0-9]*$/i.test(account || ""))
    throw Error(
      "A NetSuite sandbox account ID ending in _SB plus a number is required. Production accounts are blocked.",
    );
  if (!token || /\s/.test(token))
    throw Error(
      "Provide a valid sandbox OAuth access token through NS_OAUTH_TOKEN.",
    );
  if (!["customer", "salesOrder", "inventoryItem", "vendor"].includes(record))
    throw Error("Choose customer, salesOrder, inventoryItem or vendor.");
  const domain =
    account.replace("_", "-").toLowerCase() + ".suitetalk.api.netsuite.com";
  const res = await send(
    "https://" + domain + "/services/rest/record/v1/metadata-catalog/" + record,
    {
      method: "GET",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/schema+json",
      },
      signal: AbortSignal.timeout(20000),
    },
  );
  if (!res.ok)
    throw Error(
      "Metadata request failed with HTTP " +
        res.status +
        ". Check token lifetime, account, feature and role access.",
    );
  const data = await res.json();
  if (
    !data?.properties ||
    typeof data.properties !== "object" ||
    Array.isArray(data.properties)
  )
    throw Error("No record properties in this schema.");
  const fields = Object.keys(data.properties).sort();
  return { format: "suitemind-schema-v1", record, fields };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const result = await inspectSchema(
      process.env.NS_SANDBOX_ACCOUNT,
      process.env.NS_OAUTH_TOKEN,
      process.argv[2] || "customer",
    );
    const output = "sandbox-" + result.record + "-" + Date.now() + ".json";
    await writeFile(output, JSON.stringify(result, null, 2), {
      flag: "wx",
      mode: 0o600,
    });
    console.log(result.fields.length + " field names written to " + output);
  } catch (e) {
    console.error(
      e instanceof TypeError || e.name === "TimeoutError"
        ? "Connection failed. Check sandbox connectivity."
        : e instanceof SyntaxError
          ? "Invalid response from the metadata service."
          : e.message,
    );
    process.exitCode = 1;
  }
}
