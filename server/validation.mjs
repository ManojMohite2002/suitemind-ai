export function issues(text) {
  const list = [];
  if (
    /\b(?:commitLineItem|setCurrentLineItemValue|getDeploymentParameter|generateEmbeddings|saveAllRecords|autopilotDeploy|getCurrent|nlapiGetContext|getLine)\s*\(/i.test(
      text,
    )
  )
    list.push("Check the exact SuiteScript 2.x API name.");
  if (/\.fetch\(\s*\{\s*pageIndex/i.test(text))
    list.push("PagedData.fetch requires index.");
  if (/\.getSublistValue\(\s*\{[^}]*line\s*:\s*-\d/.test(text))
    list.push("Sublist line numbers start at zero.");
  if (
    /record\.save(?:\(\))?\s+returns (?:a |the )?(?:saved )?record\b/i.test(
      text,
    )
  )
    list.push("Record.save returns the numeric internal ID.");
  if (
    /(?:search\.)?lookupFields.{0,40}\b(?:10|5) (?:usage |governance )?units/i.test(
      text,
    )
  )
    list.push("lookupFields uses one unit.");
  if (
    /(?:default page size.{0,20}(?:100|1000)\b|(?:100|1000) (?:rows|results|records) per page by default)/i.test(
      text,
    )
  )
    list.push("Check N/search page size against Oracle.");
  return list;
}
