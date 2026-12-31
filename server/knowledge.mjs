// Concise teaching notes. The linked page documents the feature.
// Diagnostic and reconciliation steps are engineering recommendations.
export const knowledge = [
  [
    /suiteflow|workflow|execution context/i,
    "Execution contexts and workflows",
    "section_4080817850",
    "Execution context identifies the initiating channel or operation, such as User Interface, CSV Import or REST Web Services. Role and subsidiary are separate restrictions or criteria, never examples of execution contexts.",
  ],
  [
    /transfer order|in.transit inventory/i,
    "Fulfilling transfer orders",
    "section_N2312176",
    "Approval and item commitment are not shipment. Fulfillment records shipping from the source. Track the shipped quantity in transit until destination receipt. For example, fulfill 8 of 10 and receive 5 of those 8: 3 remain in transit, 2 have not shipped.",
  ],
  [
    /external[ -]?id|external (?:record )?key|\bput\b.*(?:record|rest)|rest.*\bput\b|upsert|duplicate.*order|order.*(?:timeout|retry)|timeout.*order|idempoten/i,
    "REST web services upsert",
    "article_0807093604",
    "For supported REST web services records, PUT with an external ID can create OR update. This is not a generic RESTlet guarantee. Persist a stable operation key before sending. On timeout or duplicate ID, look up that same key, compare payload and status before confirming. Stop on mismatches or uncertain outcomes. Never blindly overwrite. Retry only transient failures with bounds and backoff.",
  ],
  [
    /suiteflow|workflow/i,
    "Event-based workflow initiation",
    "section_N2730601",
    "Check target record type and subtype, event initiation (create versus update), execution context and initiation conditions. Never require a particular submit trigger for every workflow. Entering a state happens after initiation. Compare a UI creation with an integration creation under the affected role. Use a workflow for supported declarative approvals and a script when custom logic or APIs require it.",
  ],
  [
    /workflow|suiteflow/i,
    "Workflow release status",
    "section_N2779229",
    "Check Release Status on the workflow definition. Suspended stops new and running instances. Not Initiating blocks new starts but lets existing instances continue. Testing permits owner initiation only and excludes scheduled workflows. Released allows eligible users and scheduled execution subject to conditions and context. Active and Inactive are not the four Release Status options.",
  ],
  [
    /restlet.*(?:role|access|permission|admin|audience|403)|(?:role|access|403).*restlet|deployment audience/i,
    "Script deployment audience",
    "chapter_N2999041",
    "Separate deployment status and audience from authentication. Confirm the intended environment, deployment and caller role, then check record-level permissions and subsidiary restrictions. Reproduce with the least-privileged role.",
  ],
  [
    /client credentials|machine.to.machine|oauth.*(?:certificate|m2m)|\bm2m\b/i,
    "OAuth 2.0 client credentials",
    "section_162686838198",
    "For machine-to-machine client credentials, check the application, entity, role and public certificate mapping in the target account. Configure environments separately. Keep private keys out of chat and logs.",
  ],
  [
    /revenue (?:recognition|plan|arrangement)|deferred revenue|order to cash|\bARM\b/i,
    "Revenue recognition journal entries",
    "section_4357047027",
    "Under Advanced Revenue Management, inspect revenue recognition plans and resulting journal entries. Billing, cash collection and revenue recognition can occur at different times. Do not infer recognition solely from shipping or invoice dates.",
  ],
  [
    /inventory transfer|transfer order|in.transit inventory|स्थानांतरण आदेश/i,
    "Inventory transfer orders",
    "section_N2308766",
    "Compare an immediate inventory transfer with a transfer order tracking fulfillment, transit and receipt across locations. Reconcile quantities shipped versus received, checking partial receipts before reporting missing inventory.",
  ],
  [
    /record\.transform|transform.*(?:order|invoice|record)|convert.*order.*invoice/i,
    "record.transform(options)",
    "section_4267258715",
    "Use N/record and check the supported source and target pair, required features and transaction eligibility. Pass fromType, fromId and toType. The result is a Record. Set required fields and save separately. Check linked transactions before retrying.",
  ],
  [
    /bank reconciliation|match bank|bank match|bank feed|reconcile.*bank/i,
    "Matching bank data",
    "article_32131451402",
    "Match imported bank lines to posted transactions before reconciling the statement. Inspect unmatched fees, date differences and duplicates. Verify beginning and closing balances separately. Do not create a second transaction just to clear a difference.",
  ],
  [
    /dataset link|link.*dataset|suiteanalytics workbook/i,
    "Workbook dataset linking",
    "article_162627392718",
    "Identify what one row represents in each dataset. Choose compatible common keys for linked datasets. Compare totals with standalone results. One-to-many joins can repeat header amounts, so check the grain before summing.",
  ],
  [
    /csv.*(?:import|reference|mapping)|import assistant/i,
    "CSV reference types",
    "section_N349594",
    "Distinguish the record being imported from referenced records. Verify the reference type selected for each mapped field. Test with a small file and check ambiguous names and missing identifiers before a full import.",
  ],
];

export function advice(topic, hasEvidence, lang) {
  const rules = [];
  if (!hasEvidence)
    rules.push(
      "No matching source text. Explain general principles and give a verification path. Do not assert precise release changes, limits, API signatures or field IDs from memory.",
    );
  if (/restart|duplicate email/i.test(topic))
    rules.push(
      "A check followed by send is not atomic. Discuss concurrent workers and crashes after sending but before saving status. Use durable claims and reconcile uncertain delivery. Never promise exactly once.",
    );
  if (/suiteql.*saved search|saved search.*suiteql/i.test(topic))
    rules.push(
      "Both approaches can be reused. Compare analyst UI filters with query-driven reporting using one scenario. Verify schema in Records Catalog.",
    );
  if (lang === "hi" && /saved search/i.test(topic))
    rules.push(
      "For Hindi: सेव्ड सर्च में आप खोज की शर्तें और नतीजों में दिखने वाले कॉलम तय करके सहेजते हैं।",
    );
  return rules.join("\n");
}
