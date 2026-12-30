import {
  expression,
  fragment,
  issues,
  unitAnswer,
  lookup,
} from "./library.mjs";
import { review } from "./check.mjs";

const local = [
  [
    /ग्राहक.*(?:थकीत|बाकी|बकाया)|receivables aging|overdue|past due|बकाया.*इनवॉइस/i,
    "A/R Aging",
    "भुगतान की तारीख बीत जाने के बाद भी रकम बाकी हो तो इनवॉइस बकाया है। उदाहरण के लिए, 10 मई को देय बिल 11 मई तक नहीं चुकाया गया। ग्राहक की बकाया राशि A/R Aging Summary में देखें।",
    "ग्राहकाकडून येणे बाकी असलेली रक्कम A/R Aging Summary अहवालात दिसते. उदाहरणार्थ, १० मेपर्यंत देय असलेले बिल ११ मेलाही न भरल्यास ते थकीत आहे.",
  ],
  [
    /विक्रेता|आपूर्तिकर्ता|पुरवठादार|vendor bill|vendor payment/i,
    "Vendor Payment",
    "विक्रेता का बिल चुकाने पर देनदारी घटती है। ₹500 के बिल पर ₹200 चुकाने से ₹300 बाकी रहते हैं।",
    "पुरवठादाराचे बिल भरल्यावर देणे कमी होते. ₹500 पैकी ₹200 भरले तर ₹300 देणे राहते.",
  ],
  [
    /साठा|स्टॉक|आरक्षित|inventory|on.hand|available stock/i,
    "available quantity",
    "गोदाम में 100 इकाइयाँ हैं और 20 पहले से आरक्षित हैं। माल अभी गोदाम में है, लेकिन नए ऑर्डर के लिए केवल 80 इकाइयाँ उपलब्ध हैं।",
    "गोदामात 100 नग आहेत. 20 नग आधीच्या ऑर्डरसाठी राखीव आहेत. ते अजून गोदामात आहेत, पण नवीन ऑर्डरसाठी फक्त 80 नग उपलब्ध आहेत.",
  ],
  [
    /अग्रिम|आगाऊ|customer deposit/i,
    "Customer Deposit",
    "ग्राहक से अग्रिम राशि मिलने पर Customer Deposit दर्ज करें। यह देनदारी है। इसे इनवॉइस पर लागू करने से ग्राहक की बाकी रकम घटती है।",
    "ग्राहकाकडून आगाऊ पैसे घेतल्यावर Customer Deposit नोंदवा. ती रक्कम बिलाला लागू करेपर्यंत देयतेत दाखवली जाते.",
  ],
  [
    /बैंक जमा|बँक जमा|bank deposit/i,
    "bank deposit",
    "पहले मिली रकम बैंक में जमा करना नई बिक्री नहीं है। वही रकम दोबारा आय के रूप में दर्ज न करें।",
    "आधीच मिळालेले पैसे बँकेत जमा करणे म्हणजे नवीन विक्री होत नाही. तीच रक्कम पुन्हा उत्पन्न म्हणून नोंदवू नका.",
  ],
  [
    /purchase order|खरेदी आदेश|खरीद आदेश/i,
    "purchase order",
    "खरीद आदेश में खरीदार आपूर्तिकर्ता को बताता है कि उसे कौन सा सामान, कितनी मात्रा में और किस कीमत पर चाहिए।",
    "खरेदी आदेशात खरेदीदार पुरवठादाराला कोणता माल, किती आणि कोणत्या किमतीत हवा आहे हे कळवतो.",
  ],
  [
    /saved search|सेव्ड सर्च|जतन केलेला शोध/i,
    "saved search",
    "Saved Search में खोज की शर्तें और दिखने वाले कॉलम सहेजते हैं। उदाहरण के लिए, हर बार बकाया बिलों की ताज़ा सूची देख सकते हैं।",
    "Saved Search मध्ये शोधाच्या अटी आणि दिसणारे स्तंभ जतन करतात. उदाहरणार्थ, दरवेळी थकीत बिलांची अद्ययावत यादी पाहता येते.",
  ],
];
export function translation(q, lang) {
  return lang === "en" ? null : local.find(([re]) => re.test(q));
}
export const languageRule = (lang) =>
  lang === "hi"
    ? "सरल हिंदी में उत्तर दें। सही उदाहरण दें। तकनीकी नाम अलग रखें।"
    : lang === "mr"
      ? "सोप्या मराठीत उत्तर द्या. व्यवहारातील उदाहरण द्या. इंग्रजी तांत्रिक नावे जशी आहेत तशी ठेवा."
      : "";
export function referenceResponse(headers, refs, body, source) {
  return new Response(
    "data: " + JSON.stringify({ response: body }) + "\n\ndata: [DONE]\n\n",
    {
      headers: {
        ...headers,
        "Content-Type": "text/event-stream;charset=utf-8",
        "X-Reading": encodeURIComponent(JSON.stringify(refs)),
        "X-Answer-Mode": source,
      },
    },
  );
}
const labels = {
  en: "Reference mode · AI unavailable",
  hi: "संदर्भ मोड · AI उपलब्ध नहीं है",
  mr: "संदर्भ मोड · AI उपलब्ध नाही",
};
export function emergency({ refs, guide, lang, translated, mode, q, headers }) {
  const title = labels[lang];
  if (
    /\b(?:your|my|our) (?:live |production )?(?:account|tenant)\b/i.test(q) &&
    lang === "en"
  )
    return referenceResponse(
      headers,
      [],
      title +
        "\n\nI cannot see account data or execute transactions. Check the relevant record using an authorized role. Share only redacted examples.",
      "reference",
    );
  if (translated)
    return referenceResponse(
      headers,
      refs,
      title + "\n\n" + translated[lang === "hi" ? 2 : 3],
      "translated-reference",
    );
  const selected = guide.slice(
    0,
    mode === "Quick" && !/\b(?:compare|versus|vs|difference)\b/i.test(q)
      ? 1
      : 2,
  );
  const lines = selected.map((g) => "**" + g.title + "**\n\n" + g.text);
  if (!lines.length) {
    const lesson = refs.find((r) => r.kind === "Study notes" && r.preview);
    if (lesson) lines.push(lesson.title + "\n\n" + lesson.preview + "…");
  }
  const missing = {
    en: "I can’t verify a direct answer right now. Try a specific NetSuite feature or API name, or retry when AI is available.",
    hi: "अभी पक्का उत्तर उपलब्ध नहीं है। सुविधा या API का नाम लिखें या बाद में प्रयास करें।",
    mr: "आत्ता खात्रीशीर उत्तर उपलब्ध नाही. सुविधा किंवा API चे नाव लिहा किंवा नंतर प्रयत्न करा.",
  };
  const caution = {
    en: "Related notes only. Verify the details before use.",
    hi: "संबंधित अंग्रेज़ी नोट्स नीचे हैं। इन्हें इस्तेमाल करने से पहले जाँच लें।",
    mr: "संबंधित इंग्रजी नोंदी खाली आहेत. वापरण्यापूर्वी तपासा.",
  };
  return referenceResponse(
    headers,
    refs,
    title +
      "\n\n" +
      (lines.length
        ? caution[lang] + "\n\n" + lines.join("\n\n")
        : missing[lang]),
    lines.length ? "reference" : "unanswered",
  );
}
export function direct(q, lang, mode, headers, refs) {
  if (mode === "Interview") return;
  const hits = lookup(q);
  const one = fragment(q) && mode !== "Quick" ? expression(q) : "";
  if (one) {
    const query = one.startsWith("runtime.")
      ? /\.role$/.test(one)
        ? "User.role"
        : "User.id"
      : one.startsWith("search.")
        ? "search.create"
        : one.split("(")[0].replace(/^rec\./, "record.");
    const c = lookup(query)[0];
    return referenceResponse(
      headers,
      c
        ? [
            {
              title: c.title,
              url: c.url,
              kind: "Reviewed notes · Oracle reference",
            },
          ]
        : refs,
      "\x60\x60\x60js\n" + one + "\n\x60\x60\x60",
      "expression",
    );
  }
  const u = lang === "en" && unitAnswer(q, hits);
  if (
    u &&
    /^(?:what|how|does|which|is|governance|cost|usage|record\.|search\.|query\.)/i.test(
      q.trim(),
    ) &&
    !/code|script example|write|tutorial|debug/i.test(q)
  )
    return referenceResponse(headers, refs, u, "unit-table");
}
export async function checked(generate, messages, isFragment, lang) {
  const validate = (t) => {
    const errors = issues(t);
    if (isFragment) {
      const code = t
        .trim()
        .replace(/^\x60\x60\x60(?:js|javascript|suitescript)?\s*/i, "")
        .replace(/\x60\x60\x60$/, "")
        .trim();
      if (/define\s*\(|@NScriptType/.test(code))
        errors.push("Only one expression.");
      errors.push(...review(code, true));
    }
    if (
      lang !== "en" &&
      !isFragment &&
      (!/[\u0900-\u097f]/.test(t) ||
        /[a-z][\u0900-\u097f]|[\u0900-\u097f][a-z]/i.test(t))
    )
      errors.push(languageRule(lang));
    return errors;
  };
  const answer = await generate(messages),
    bad = validate(answer);
  if (!bad.length) return answer;
  const revised = await generate([
    ...messages,
    { role: "assistant", content: answer },
    { role: "user", content: "Correct the response: " + bad.join(" ") },
  ]);
  if (validate(revised).length) throw Error("Verification failed");
  return revised;
}
