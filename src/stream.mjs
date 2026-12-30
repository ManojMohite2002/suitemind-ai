export async function streamText(response, update) {
  if (
    !response.ok ||
    !response.body ||
    !response.headers.get("content-type")?.includes("text/event-stream")
  )
    throw Error("Missing answer stream");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "",
    text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += value || "";
      const lines = buffer.split("\n");
      buffer = done ? "" : lines.pop();
      for (let line of lines) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") {
          if (!text.trim()) throw Error("Empty answer");
          return text.trim();
        }
        if (!payload) continue;
        const msg = JSON.parse(payload);
        if ((msg.finish_reason ?? msg.choices?.[0]?.finish_reason) === "length") throw Error("Incomplete stream");
        if (msg.error || msg.errors?.length)
          throw Error("Generation unavailable");
        const part = msg.choices?.[0]?.delta?.content ?? msg.response;
        if (typeof part === "string" || typeof part === "number") {
          text += part;
          if (text.length > 24000) throw Error("Answer too long");
          update(text);
        }
      }
      if (done) break;
    }
    throw Error("Incomplete stream");
  } finally {
    await reader.cancel().catch(() => {});
  }
}

