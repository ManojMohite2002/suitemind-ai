// Coverage checks for specific English explanations, not a truth classifier.
const checks = [
  [
    /inventory transfer.*transfer order|transfer order.*inventory transfer/i,
    /^(?=[\s\S]*immediate)(?=[\s\S]*fulfill)(?=[\s\S]*transit)(?=[\s\S]*(?:receipt|receiv))/i,
    "Compare immediate inventory transfer with transfer order fulfillment, transit and receipt. Approval alone does not ship goods. Use a quantity example.",
  ],
  [
    /map.?reduce.*(?:stages|sequence|order of execution)|stages.*map.?reduce/i,
    /getInputData[\s\S]*\bmap\b[\s\S]*shuffle[\s\S]*\breduce\b[\s\S]*\bsummarize\b/i,
    "List getInputData, map, automatic shuffle, reduce, summarize in order. Distinguish optional entry points.",
  ],
  [
    /order to cash|\bo2c\b/i,
    /(?=[\s\S]*fulfill)(?=[\s\S]*invoic)(?=[\s\S]*payment)(?=[\s\S]*appl)/i,
    "For a credit sale include fulfillment, invoice, customer payment and applying it to the invoice.",
  ],
  [
    /duplicate external id|(?:timeout|timed out).*order|order.*(?:timeout|timed out)/i,
    /(?=[\s\S]*(?:key|external id))(?=[\s\S]*(?:payload|contents|line items|amount))(?=[\s\S]*(?:status|state))/i,
    "Reconcile the same operation key against record contents and status before treating the order as successful.",
  ],
  [
    /(?:workflow|suiteflow)[\s\S]{0,160}(?:doesn.t start|never starts|won.t start|not starting|fails to start|does not start|isn.t starting|not triggering)/i,
    /^(?![\s\S]*after record submit)(?=[\s\S]*release)(?=[\s\S]*context)(?=[\s\S]*(?:user interface|\bUI\b|CSV import|web services))(?=[\s\S]*(?:create|creation|event))(?=[\s\S]*condition)/i,
    "Check release status and eligibility, initiation event (creation versus update), execution context (User Interface vs CSV Import) and conditions. Never use role or subsidiary as execution context examples. Do not prescribe a fixed submit trigger. Compare a sandbox UI creation with the failing path and inspect workflow history.",
  ],
];
export function coverage(topic) {
  return checks.filter(([match]) => match.test(topic));
}
export async function verifiedAnswer(generate, messages, rules) {
  const missing = (text) =>
    rules
      .filter(([, pattern]) => !pattern.test(text))
      .map(([, , note]) => note);
  const request = [
    {
      role: "system",
      content:
        messages[0]?.content +
        "\nRelevant completeness checks: " +
        rules.map(([, , note]) => note).join(" "),
    },
    ...messages.slice(1),
  ];
  const draft = await generate(request);
  const gaps = missing(draft);
  if (!gaps.length) return draft;
  const revision = await generate([
    ...request,
    { role: "assistant", content: draft },
    {
      role: "user",
      content:
        "Revise the full answer within my original scope and length. Address these missing points: " +
        gaps.join(" "),
    },
  ]);
  const remaining = missing(revision);
  return remaining.length
    ? (/after record submit/i.test(revision) &&
      remaining.some((note) => note.includes("execution context"))
        ? "Workflow initiation depends on the configured event and the business requirement. A specific submit trigger is not universally required."
        : revision) +
        "\n\n**Check before relying on this answer** — " +
        remaining.join(" ")
    : revision;
}

export async function deadline(task, ms) {
  let timer;
  try {
    return await Promise.race([
      task,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Model deadline")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
