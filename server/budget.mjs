import { deadline } from "./quality.mjs";
const day = 86400000;
export const exhausted = (e) =>
  /neuron|quota|daily limit|free allocation|3036/i.test(String(e?.message));
export function estimate(input) {
  const bytes = new TextEncoder().encode(JSON.stringify(input.messages)).length;
  return Math.ceil((bytes / 3 + 128) * 0.026668 + input.max_tokens * 0.204805);
}
export function update(old, event, now, limit = 8000) {
  const reset = (Math.floor(now / day) + 1) * day;
  const state =
    old?.reset === reset
      ? { ...old }
      : { reset, used: 0, calls: 0, failures: 0, until: 0 };
  if (event.reset === reset) {
    if (event.type === "quota") state.until = reset;
    if (event.type === "failure" && ++state.failures >= 3) {
      state.until = Math.max(state.until, now + 60000);
      state.failures = 0;
    }
    if (event.type === "ok") {
      state.failures = 0;
      state.used = Math.max(0, state.used - event.refund);
    }
  }
  const remaining = Math.max(0, limit - state.used);
  const reason =
    state.until >= reset
      ? "quota"
      : state.until > now
        ? "cooldown"
        : remaining < (event.cost || 1)
          ? "budget"
          : null;
  if (event.type === "reserve" && !reason) {
    state.calls++;
    state.used += event.cost;
  }
  return {
    state,
    view: {
      reason,
      reset,
      limit,
      remaining: Math.max(0, limit - state.used),
      calls: state.calls,
      retry: reason
        ? Math.ceil(
            ((reason === "cooldown" ? state.until : reset) - now) / 1000,
          )
        : 0,
    },
  };
}
export class SuiteBudget {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.limit = Number(env.DAILY_BUDGET ?? 8000);
  }
  async fetch(req) {
    const event = await req.json();
    return this.ctx.blockConcurrencyWhile(async () => {
      const store = this.ctx.storage;
      const old = await store.get("day");
      const { state, view } = update(
        old,
        event,
        Date.now(),
        Number.isInteger(this.limit) && this.limit >= 0 ? this.limit : 0,
      );
      if (event.type !== "status") await store.put("day", state);
      return Response.json(view);
    });
  }
}
export async function ledger(env, event) {
  const ns = env.BUDGET;
  const stub = ns.get(ns.idFromName("global"));
  const r = await deadline(
    stub.fetch("https://budget.internal/", {
      method: "POST",
      body: JSON.stringify(event),
    }),
    3500,
  );
  if (!r.ok) throw Error("Ledger offline");
  return r.json();
}
export function guarded(env, headers) {
  return async (model, input) => {
    const cost = estimate(input);
    let ticket;
    try {
      ticket = await ledger(env, { type: "reserve", cost });
    } catch {
      headers["X-AI-Status"] = "cooldown";
      headers["Retry-After"] = "60";
      throw Error("Budget unavailable");
    }
    if (ticket.reason) {
      headers["X-AI-Status"] = ticket.reason;
      headers["Retry-After"] = String(ticket.retry);
      throw Error(ticket.reason);
    }
    const finish = (event) =>
      ledger(env, { ...event, reset: ticket.reset }).catch(() => {});
    try {
      const result = await deadline(env.AI.run(model, input), 25000);
      const u = result?.usage;
      const actual = Math.ceil(
        u?.prompt_tokens * 0.026668 + u?.completion_tokens * 0.204805,
      );
      await finish({
        type: "ok",
        refund: Number.isFinite(actual) && actual > 0 ? cost - actual : 0,
      });
      return result;
    } catch (e) {
      if (exhausted(e)) {
        headers["Retry-After"] = String(
          Math.max(1, Math.ceil((ticket.reset - Date.now()) / 1000)),
        );
        headers["X-AI-Status"] = "quota";
      }
      await finish({ type: exhausted(e) ? "quota" : "failure" });
      throw e;
    }
  };
}
