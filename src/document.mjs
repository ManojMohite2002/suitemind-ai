export async function readDocument(file) {
  if (!file || !file.size || file.size > 5242880)
    throw Error("Choose a nonempty file up to 5 MB.");
  if (!/\.(pdf|txt|md|csv|json|js)$/i.test(file.name))
    throw Error("Unsupported document type.");
  const tooLarge = "Choose a document with up to 250,000 characters.";
  if (!/\.pdf$/i.test(file.name)) {
    const text = await file.text();
    if (text.length > 250000) throw Error(tooLarge);
    if (text.includes("\0"))
      throw Error("This file does not appear to be plain text.");
    return { unit: "Section", pages: text.match(/[\s\S]{1,3500}/g) || [] };
  }
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const worker = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
  pdf.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
    disableFontFace: true,
    enableXfa: false,
  });
  const pages = [];
  try {
    const doc = await task.promise;
    if (doc.numPages > 80) throw Error("PDFs are limited to 80 pages.");
    let size = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i),
        result = await page.getTextContent();
      const body = result.items.map((x) => x.str || "").join(" ");
      if ((size += body.length) > 250000) throw Error(tooLarge);
      pages.push(body);
      page.cleanup();
    }
    return { unit: "Page", pages };
  } catch (e) {
    if (e.message === tooLarge || e.message.includes("80 pages")) throw e;
    throw Error("Could not extract the PDF. Use a readable, unencrypted file.");
  } finally {
    await task.destroy();
  }
}
