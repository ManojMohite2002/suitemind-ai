import {
  expression,
  fragment,
  issues,
  unitAnswer,
  lookup,
} from "./library.mjs";
import { parse } from "acorn";
import { review } from "./check.mjs";

const local = [
  [
    /sandbox|सैंडबॉक्स|सँडबॉक्स/i,
    "sandbox",
    "Sandbox में आप असली कामकाज को बदले बिना नए बदलाव जाँच सकते हैं। परीक्षण से पहले ईमेल और बाहरी सेवाओं की सेटिंग जाँचें।",
    "Sandbox मध्ये प्रत्यक्ष कामकाजावर परिणाम न करता बदल तपासता येतात. चाचणीपूर्वी ईमेल आणि बाह्य सेवांची जोडणी तपासा.",
  ],
  [
    /sales order|बिक्री आदेश|विक्री आदेश/i,
    "sales order",
    "Sales Order में ग्राहक का ऑर्डर दर्ज होता है। इससे अपने आप खाते में रकम दर्ज नहीं होती। उधार बिक्री में Invoice बनने पर ग्राहक की देनदारी दर्ज होती है।",
    "Sales Order मध्ये ग्राहकाची मागणी नोंदवली जाते. यामुळे खात्यात लगेच रक्कम नोंदवली जात नाही. उधारीचे बिल तयार केल्यावर ग्राहकाकडून येणे असलेली रक्कम नोंदवली जाते.",
  ],
  [
    /suitelet|सूटलेट/i,
    "Suitelet",
    "Suitelet सर्वर पर चलता है। इसका onRequest फ़ंक्शन GET या POST अनुरोध लेकर जवाब भेजता है। उदाहरण के लिए, कर्मचारी को एक फ़ॉर्म दिखाया जा सकता है।",
    "Suitelet सर्व्हरवर चालते. त्यातील onRequest फंक्शन GET किंवा POST विनंती स्वीकारून उत्तर पाठवते. उदाहरणार्थ, कर्मचाऱ्याला फॉर्म दाखवता येतो.",
  ],
  [
    /map.?reduce|मैप रिड्यूस|मॅप रिड्यूस/i,
    "Map/Reduce",
    "Map/Reduce बड़े काम को छोटे हिस्सों में बाँटता है। getInputData के बाद map और reduce में से कम से कम एक ज़रूरी है। shuffle एक जैसी कुंजियों को अपने आप समूहों में रखता है। अंत में summarize वैकल्पिक है।",
    "Map/Reduce मोठे काम लहान भागांत विभागते. getInputData नंतर map आणि reduce यांपैकी किमान एक आवश्यक आहे. shuffle समान कळांच्या नोंदी आपोआप एकत्र करते. शेवटी summarize ऐच्छिक आहे.",
  ],
  [
    /workflow|suiteflow|वर्कफ्लो|वर्कफ़्लो/i,
    "SuiteFlow",
    "SuiteFlow में नियम बनाकर काम के चरण तय कर सकते हैं। उदाहरण के लिए, तय सीमा से बड़े खरीद आदेश को प्रबंधक की मंज़ूरी के लिए भेजें।",
    "SuiteFlow मध्ये नियम वापरून कामाचे टप्पे ठरवता येतात. उदाहरणार्थ, ठरावीक मर्यादेपेक्षा मोठा खरेदी आदेश व्यवस्थापकाकडे मंजुरीसाठी पाठवता येतो.",
  ],
  [
    /credit memo|क्रेडिट मेमो/i,
    "credit memo",
    "Credit Memo से ग्राहक की बकाया राशि घट सकती है। ₹500 के बिल पर ₹100 का क्रेडिट लगाने से ₹400 बाकी रहते हैं।",
    "Credit Memo बिलाला लागू केल्यावर ग्राहकाची थकबाकी कमी होते. ₹500 च्या बिलावर ₹100 जमा केल्यास ₹400 बाकी राहतात.",
  ],

  [
    /ग्राहक.*(?:थकीत|बाकी|बकाया)|receivables aging|overdue|past due|बकाया.*इनवॉइस/i,
    "A/R Aging",
    "भुगतान की तारीख बीत जाने के बाद भी रकम बाकी हो तो इनवॉइस बकाया है। उदाहरण के लिए, 10 मई को देय बिल 11 मई तक नहीं चुकाया गया। ग्राहक की बकाया राशि A/R Aging Summary में देखें।",
    "ग्राहकाकडून येणे बाकी असलेली रक्कम A/R Aging Summary अहवालात दिसते. उदाहरणार्थ, १० मेपर्यंत देय असलेले बिल ११ मेलाही न भरल्यास ते थकीत आहे.",
  ],
  [
    /विक्रेता.*(?:भुगतान|बिल)|आपूर्तिकर्ता.*भुगतान|पुरवठादार.*(?:बिल|देय)|vendor bill|vendor payment/i,
    "Vendor Payment",
    "विक्रेता का बिल चुकाने पर देनदारी घटती है। ₹500 के बिल पर ₹200 चुकाने से ₹300 बाकी रहते हैं।",
    "पुरवठादाराचे बिल भरल्यावर देणे कमी होते. ₹500 पैकी ₹200 भरले तर ₹300 देणे राहते.",
  ],
  [
    /साठा|स्टॉक|आरक्षित|available inventory|inventory availability|on.hand|available stock/i,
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
const practiceNotes = [
  [
    /\b(?:hallucinat\w*|unsupported (?:facts?|claims?)|factual (?:invention|error)s?)\b/i,
    "Check each draft against an approved source. Divide the number of drafts containing at least one unsupported claim by the total reviewed, then multiply by 100. Count each draft once. Track severity separately.",
  ],
  [
    /\b(?:embedding|vectoriz\w+|vector)s?\b.*(?:privacy|anonymous|anonymi\w+|sensitive)/i,
    "Embedding text is not a guarantee of anonymity. Minimize the input and protect stored vectors with the same access and retention controls as sensitive source material.",
  ],
  [
    /(?:bank|payment).{0,40}(?:change|update|instruction)|(?:change|update).{0,40}(?:bank|payment)/i,
    "For changes to supplier payment details, require an authorized human reviewer and verify the request using a known independent contact channel before making any change. Model confidence cannot authorize payment changes.",
  ],
  [
    /untrusted|prompt injection/i,
    "Treat imported text as data. Separate instructions from source material, allow only approved tools and require human confirmation for consequential changes.",
  ],
];
export function practiceGuide(q) {
  return practiceNotes.find(([match]) => match.test(q))?.[1] || "";
}
export function emergency({ refs, guide, lang, translated, mode, q, headers }) {
  const title =
    headers["X-AI-Status"] === "verification" && lang === "en"
      ? "Reference mode · generated draft failed a validation check"
      : labels[lang];
  const practice =
    lang === "en" && practiceNotes.find(([test]) => test.test(q));
  if (practice)
    return referenceResponse(
      headers,
      [],
      title + "\n\n**Engineering guidance**\n\n" + practice[1],
      "reference",
    );
  if (
    /\b(?:can you|are you able to|please|directly)\b.{0,80}\b(?:your|my|our) (?:live |production )?(?:account|tenant)\b/i.test(
      q,
    ) &&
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
  if (!lines.length && /week\s*\d+|lesson|study note/i.test(q)) {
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
    const prompt = messages.at(-1)?.content || "";
    if (
      lang === "en" &&
      /workflow|suiteflow/i.test(prompt) &&
      /release status|new instances|initiation status|not initiating|suspended/i.test(
        prompt,
      ) &&
      (!/release status/i.test(t) ||
        !/not initiating|released|suspended|testing/i.test(t))
    ) {
      errors.push(
        "Use the actual Release Status field and relevant NetSuite values. Explain which modes allow new instances.",
      );
    }
    const size = prompt.match(/\bpage\s*size\s*(?:of|=|:)?\s*(\d+)\b/i);
    if (
      lang === "en" &&
      size &&
      /search\.runPaged|N\/search/i.test(prompt) &&
      !/suiteql|N\/query|from\s+(?:a\s+)?page/i.test(prompt) &&
      /\b(?:can i|is it legal|is it valid)\b/i.test(prompt) &&
      (+size[1] < 5 || +size[1] > 1000) &&
      /^\s*(?:\*\*)?yes\b/i.test(t)
    ) {
      errors.push(
        "Answer No. N/search Search.runPaged accepts 5 through 1000. The requested size is outside this range.",
      );
    }
    if (
      lang === "en" &&
      /\bwhy\b.*\btransfer orders?\b/i.test(prompt) &&
      /warehouse|locations?/i.test(prompt) &&
      !/transit|recei(?:pt|v)/i.test(t)
    ) {
      errors.push(
        "Explain tracking from shipment through in-transit inventory to receipt.",
      );
    }
    if (isFragment) {
      const code = t
        .trim()
        .replace(/^\x60\x60\x60(?:js|javascript|suitescript)?\s*/i, "")
        .replace(/\x60\x60\x60$/, "")
        .trim();
      if (/define\s*\(|@NScriptType/.test(code))
        errors.push("Only one expression.");
      errors.push(...review(code, true));
      if (
        !errors.length &&
        /\b(?:one|single|only|just)\b/i.test(messages.at(-1)?.content || "")
      ) {
        const { body } = parse(code, { ecmaVersion: 2022 });
        if (body.length !== 1 || body[0].type !== "ExpressionStatement")
          errors.push("Return only a single expression.");
      }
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
