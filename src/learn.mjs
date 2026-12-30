export const tracks = [
  [
    "ERP foundations",
    1,
    "Which record usually describes a party that buys from you?",
    ["Vendor", "Customer", "Subsidiary"],
    1,
    "A customer buys from you. A vendor supplies you.",
  ],
  [
    "System architecture",
    6,
    "When should an order validation block a save?",
    ["beforeSubmit", "afterSubmit", "summarize"],
    0,
    "beforeSubmit can reject an invalid record before it is saved.",
  ],
  [
    "Business processes",
    12,
    "What records goods arriving from a supplier?",
    ["Sales order", "Vendor credit", "Item receipt"],
    2,
    "Item receipts record incoming goods against a purchase order.",
  ],
  [
    "Finance & tax",
    17,
    "What does bank reconciliation compare?",
    [
      "Inventory and purchase orders",
      "Book entries and bank statements",
      "Invoices and sales orders",
    ],
    1,
    "Matching book entries to bank activity helps identify timing differences and errors.",
  ],
  [
    "Reporting & analytics",
    26,
    "Which saved search summary type combines identical values into a row?",
    ["Group", "Sum", "Count"],
    0,
    "Group puts identical values together. Sum and Count calculate aggregates.",
  ],
  [
    "AI & automation",
    29,
    "Where can a SuiteScript call N/llm?",
    [
      "Directly in browser JavaScript",
      "In a client script",
      "In a server script",
    ],
    2,
    "Call the module from a supported server script.",
  ],
];
export const trackOf = (week) => tracks.findLastIndex((t) => +week >= t[1]);
export function updateList(list, id) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}
export const blank = { done: [], stars: [], quiz: [] };
export function normalize(input) {
  const filter = (items, valid) => [
    ...new Set(Array.isArray(items) ? items.filter(valid) : []),
  ];
  const week = (x) =>
    typeof x === "string" && /^(0[1-9]|[12][0-9]|3[0-5])$/.test(x);
  return {
    done: filter(input?.done, week),
    stars: filter(input?.stars, week),
    quiz: filter(
      input?.quiz,
      (x) => Number.isInteger(x) && x >= 0 && x < tracks.length,
    ),
  };
}
