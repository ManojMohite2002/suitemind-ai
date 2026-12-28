// Ordered by week in the public learning catalog. Prefer a specific phrase over a broad product match.
const rules = [
  [
    /erp fundamentals|enterprise resource planning/,
    "ERP ties orders, stock and accounting together through related records. Trace one sale through fulfillment, invoicing and payment.",
  ],
  [
    /master data|customer master|vendor master/,
    "Master records identify entities such as customers, vendors and items. Transactions reference these records, so duplicates can split reporting across multiple IDs.",
  ],
  [
    /item types?|item architecture|inventory item|non.inventory/,
    "Start by asking whether stock must be tracked. Then check how the item is purchased, sold and posted to accounts.",
  ],
  [
    /costing|average cost|standard cost|inventory valuation/,
    "Costing determines which costs leave inventory when goods are sold. Compare the same receipts and sale under each costing method.",
  ],
  [
    /revenue recognition|advanced revenue management/,
    "Billing and revenue recognition can occur at different times. Review the revenue arrangement, rules and plans for each performance obligation.",
  ],
  [
    /subsidiar|oneworld|multi.entity/,
    "Start with the subsidiary involved in the transaction. Check its base currency, accessible records and the role used to run the process.",
  ],
  [
    /item interactions|item fulfillment|item receipt/,
    "An item receipt records incoming goods. A fulfillment records goods leaving for a customer. Review the linked purchase or sales order for remaining quantities.",
  ],
  [
    /reporting and valuation|valuation report/,
    "When reconciling valuation reports, align the accounting period, subsidiary, location and inventory accounts before comparing totals.",
  ],
  [
    /suiteflow|workflow|approval routing|suitelet|client script|user event|beforeload|beforesubmit|aftersubmit|scheduled script|sdf|suitecloud development framework/,
    "Choose the execution point first. A workflow can manage approval states. A client script handles form events. A user event script runs around record operations on the server.",
  ],
  [
    /item governance|item risk/,
    "For item setup, review which roles can create or edit items, which fields are required, and how exceptions are approved.",
  ],
  [
    /gl impact|transaction lifecycle|posting transaction|general ledger/,
    "Follow the linked transactions and inspect their GL Impact. An order and its invoice represent different events and can have different posting behavior.",
  ],
  [
    /procure.to.pay|p2p|purchase order|vendor bill|three.way match/,
    "A common purchasing flow is purchase order → item receipt → vendor bill → payment. Compare quantities and rates on the order, receipt and bill to investigate mismatches.",
  ],
  [
    /purchase return|vendor credit|vendor return/,
    "A vendor return handles goods going back to a supplier. A vendor credit records the adjustment that can reduce an outstanding bill.",
  ],
  [
    /order.to.cash|o2c|sales order|customer payment/,
    "A common flow is sales order → fulfillment → invoice → customer payment. Check quantities fulfilled and billed separately before diagnosing an open order.",
  ],
  [
    /sales return|return authorization|customer refund|credit memo/,
    "Track the return authorization, receipt and credit separately. A credit memo adjusts the customer balance, while a refund returns funds.",
  ],
  [
    /record.to.report|r2r|trial balance/,
    "Record-to-report starts with posted transactions, then reconciliations and closing adjustments, and ends with financial statements.",
  ],
  [
    /dunning|credit management|credit limit/,
    "Dunning follows up on overdue balances. Check the aging of invoices, customer exclusions and the reminders already sent.",
  ],
  [
    /bank rec|bank match|bank statement/,
    "Match statement lines to existing transactions first. Investigate unmatched dates, amounts and references before creating new entries.",
  ],
  [
    /intercompany|elimination/,
    "Compare balances on both sides of an intercompany transaction. Check the elimination settings and consolidated reporting context.",
  ],
  [
    /deferred revenue|deferral/,
    "Deferred revenue is an amount billed or received before it is earned. A recognition schedule can spread the earned amount across periods.",
  ],
  [
    /suitetax|legacy tax/,
    "First identify which tax framework the account uses. The setup and troubleshooting steps differ between legacy tax and SuiteTax.",
  ],
  [
    /tax calculation|tax code|nexus/,
    "For a tax discrepancy, compare the transaction date, locations, applicable nexus and tax details. Confirm jurisdiction-specific rules with a qualified adviser.",
  ],
  [
    /multicurrency|multi.currency|revaluation|foreign currency|exchange rate/,
    "Compare the transaction currency, subsidiary base currency and exchange rate. Open foreign balances may also be revalued at period end.",
  ],
  [
    /period close|close a period|accounting period|month.end close/,
    "Review the period-close checklist, outstanding posting tasks and role permissions. Check the affected subsidiary before changing period settings.",
  ],
  [
    /budget|financial reporting/,
    "When comparing budget and actuals, align the account, period, subsidiary and reporting dimensions. Then investigate the largest variances.",
  ],
  [
    /\bkpi|dashboard|scorecard/,
    "Define what the metric counts, which date drives it and who should see it. Validate the dashboard result against its underlying records.",
  ],
  [
    /saved search|n\/search|सेव्ड सर्च|सेव्ह्ड सर्च/,
    "A saved search is a reusable query configured in NetSuite. Criteria filter records, Results define columns and summaries, and Audience controls who can find it subject to permissions.",
  ],
  [
    /main line|mainline|duplicate rows|summary search|search performance|search formula|search duplicates/,
    "For duplicate transaction results, decide whether each row should represent a transaction or a line. Check line filters and one-to-many joins before adding a summary.",
  ],
  [
    /netsuite ai|ai features|ai in netsuite/,
    "Separate writing assistance, developer tools and integrations. Each has different access requirements. Check enabled features and permissions in the target account.",
  ],
  [
    /model context protocol|\bmcp\b/,
    "MCP connects an AI client to approved tools. For an ERP example, start with a read-only lookup and return only fields the user can access.",
  ],
  [
    /claude.*rest|rest.*claude/,
    "An outbound integration sends a selected payload to an AI endpoint. Keep credentials server-side, minimize record data and validate the returned content.",
  ],
  [
    /n\/llm|llm module/,
    "N/llm is a SuiteScript module for language-model tasks. Use synthetic inputs to test the response format and review output before changing records.",
  ],
  [
    /ai connector|connector service/,
    "Check which tools the connector exposes and which permissions the connected role has. Test a read-only request before considering writes.",
  ],
  [
    /prompt studio|text enhance|प्रॉम्प्ट स्टूडियो|प्रॉम्प्ट स्टुडिओ/,
    "Prompt Studio manages reusable instructions for generative AI. Text Enhance helps a user draft or revise field text. Test with sample inputs and review generated text before saving.",
  ],
  [
    /suitecloud developer assistant|developer assistant/,
    "Use the developer assistant to investigate a small script example. Reproduce the error and run tests to verify any proposed fix.",
  ],
];
export function weeks(q) {
  const s = q.toLowerCase();
  if (/mahesh|\bhis\b|महेश/.test(s)) return [];
  const hits = rules.flatMap(([re], i) => (re.test(s) ? [i + 1] : []));
  if (hits.includes(28) && hits.includes(27)) hits.reverse();
  return hits.slice(0, 2);
}
const oracle = "https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/";
export function resources(q, lang, catalog) {
  const s = q.toLowerCase(),
    results = [];
  if (/mahesh|\bhis\b|महेश/.test(s)) return results;
  function add(title, path, en, hi, mr) {
    results.push({
      id: "ns" + results.length,
      title,
      path,
      text: { hi, mr }[lang] || en,
      tags: "NetSuite",
      more: "",
    });
  }
  if (/suiteql|n\/query/.test(s))
    add(
      "Oracle · SuiteQL",
      oracle + "section_156257770590.html",
      "SuiteQL queries the analytics data source using SQL. Use N/query in SuiteScript, SuiteTalk REST web services or SuiteAnalytics Connect. Check record and field availability for your role.",
      "SuiteQL से SQL के ज़रिए NetSuite के डेटा का विश्लेषण कर सकते हैं। SuiteScript में N/query का उपयोग होता है।",
      "SuiteQL द्वारे SQL वापरून NetSuite मधील माहितीचे विश्लेषण करता येते. SuiteScript मध्ये N/query वापरता येते.",
    );
  for (const n of weeks(q)) {
    const item = catalog.find((v) => Number(v.week) === n);
    if (!item) continue;
    const hi =
      n === 27
        ? "Saved Search में फ़िल्टर, परिणाम और सारांश सहेजकर बार-बार उपयोग कर सकते हैं।"
        : n === 34
          ? "Prompt Studio में AI के निर्देश बनाए और जाँचे जाते हैं। Text Enhance फ़ील्ड में लिखने में मदद करता है।"
          : "इस विषय के उदाहरण और प्रक्रिया अंग्रेज़ी में इस पाठ में देखें।";
    const mr =
      n === 27
        ? "Saved Search मध्ये फिल्टर, निकाल आणि सारांश जतन करून पुन्हा वापरता येतात."
        : n === 34
          ? "Prompt Studio मध्ये AI साठी सूचना तयार करून तपासता येतात. Text Enhance मजकूर लिहिण्यास मदत करते."
          : "या विषयाची प्रक्रिया आणि उदाहरणे इंग्रजीत या धड्यात पाहा.";
    add(
      "Week " + item.week + " · " + item.title,
      "https://github.com/ManojMohite2002/NetSuite-Learning/blob/main/" +
        item.path,
      rules[n - 1][1],
      hi,
      mr,
    );
  }
  if (
    /suitelet|user event|client script|beforeload|beforesubmit|aftersubmit/i.test(
      s,
    )
  ) {
    const user = /user event|beforeload|beforesubmit|aftersubmit/i.test(s);
    results.unshift({
      id: "script",
      tags: "SuiteScript",
      title: "Oracle · SuiteScript",
      path: oracle + "article_163726005075.html",
      more: "",
      text:
        lang === "en"
          ? user
            ? "A user event script runs on the server around a record operation. Use beforeLoad for form customization, beforeSubmit for validation before saving, and afterSubmit for follow-up work after a successful save."
            : "A client script responds to form interactions in the browser. A Suitelet is a server-side script that handles HTTP requests and can render a custom form."
          : lang === "hi"
            ? "User Event स्क्रिप्ट सर्वर पर चलती है। Client Script ब्राउज़र में चलती है।"
            : "User Event स्क्रिप्ट सर्व्हरवर चालते. Client Script ब्राउझरमध्ये चालते.",
    });
  }
  if (
    !results.length &&
    /suitetalk|suiteanalytics|suiteapp|wms\b|fixed asset|\bfam\b|suitecommerce|inventory management|netsuite .*(setup|permissions|roles|error|deployment)/.test(
      s,
    )
  )
    add(
      "Oracle · NetSuite Help Center",
      oracle + "index.html",
      "I don’t have an exact offline answer. Check the Oracle Help Center for this feature and your account configuration.",
      "इस सुविधा की जानकारी Oracle Help Center में देखें।",
      "या सुविधेसाठी Oracle Help Center पाहा.",
    );
  return results;
}
export function retrieveNotes(q, notes, prior = "") {
  const hits = weeks(q);
  if (
    !hits.length &&
    /^(what about|how|why|can you|give|show|and |then |और|मग|उदाहरण)/i.test(q)
  )
    hits.push(...weeks(prior));
  const words = [
    ...new Set(q.toLowerCase().match(/[a-z0-9]{4,}/g) || []),
  ].filter(
    (w) =>
      ![
        "what",
        "netsuite",
        "about",
        "explain",
        "which",
        "does",
        "that",
        "with",
        "from",
      ].includes(w),
  );
  return notes
    .filter((x) => hits.includes(Number(x.week)))
    .map((x) => {
      const ranked = x.prose
        .map((line) => ({
          line,
          score: words.filter((w) => line.toLowerCase().includes(w)).length,
        }))
        .sort((a, b) => b.score - a.score);
      return (
        x.title +
        " " +
        ranked
          .slice(0, 6)
          .map((r) => r.line)
          .join(" ")
          .slice(0, 950)
      );
    })
    .join("\n");
}
