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
  for (const [subject, limit, expected] of [
    [
      "Suitelet",
      /\bsuitelet(?: execution)? (?:has|allows|is limited to|limit is|can use)(?: a)?(?: maximum of| up to)? ([\d,]+) (?:usage )?units/gi,
      1000,
    ],
    [
      "Scheduled script",
      /\bscheduled script(?: execution)? (?:has|allows|is limited to|limit is|can use)(?: a)?(?: maximum of| up to)? ([\d,]+) (?:usage )?units/gi,
      10000,
    ],
    [
      "Map/Reduce",
      /persisted data (?:limit is|is capped at|is limited to) ([\d,]+)\s*MB/gi,
      200,
    ],
  ]) {
    for (const m of text.matchAll(limit)) {
      if (Number(m[1].replaceAll(",", "")) !== expected)
        list.push("Verify " + subject + " limit. Expected " + expected + ".");
    }
  }
  if (
    /\bsuitelet.{0,30}(?:no fixed|unlimited) (?:hard )?(?:usage|governance)/i.test(
      text,
    )
  )
    list.push("Suitelet limit is 1000 units.");
  return list;
}
