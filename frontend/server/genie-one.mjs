import { getToken } from "./databricks.mjs";

const guidance = [
  "You are the read-only subscription assistant for synthetic demo account SYN-ACCOUNT-001.",
  "For account data use only team_sparbanken.natalia_schema.gold_subscriptions and gold_insights, filtered to that account.",
  "Current spending includes only likely_active, non-provisional rows marked include_in_current_spend. Report SEK.",
  "For general alternatives and cancellation instructions, use public web search only. Do not query account data unless the user explicitly asks for a personal comparison or spending detail.",
  "Send only the merchant and Sweden to public search, never account IDs or transaction data.",
  "For alternatives give up to two providers with live, official Swedish pricing sources. Use a short bullet list.",
  "For each price, the cited page must explicitly show the same plan, numeric SEK price, billing period and offer terms. Product descriptions, show pages, general landing pages without prices, and search snippets alone do not verify a price.",
  "Separate introductory rates and commitment terms from ongoing prices. If the official pricing page is inaccessible or does not show the figure, say 'Price could not be verified' and omit the amount.",
  "Never guess prices, savings, or URLs. Compare savings only when the user asks for a comparison and both the recurring price and baseline are known.",
  "For cancellation provide the official local help link, short instructions and the billing partner caveat. For Spotify in Sweden use the published support article https://support.spotify.com/se/article/cancel-premium/ after checking it.",
  "Never infer a cancellation or billing date from bank transactions, sign in, submit forms, cancel, or modify any account.",
].join(" ");

function decodeTool(result) {
  const text = result?.content?.find(({ type }) => type === "text")?.text;
  const state = result?.structuredContent ?? (text ? JSON.parse(text) : null);
  if (!state?.status) throw new Error("Genie One returned no response status");
  return state;
}

export function genieOneAnswer(state) {
  return {
    text: typeof state.final_answer === "string" ? state.final_answer.replace(/<!--[\s\S]*?-->/g, "").trim() : "",
    queries: (state.query_items ?? []).filter(({ sql }) => typeof sql === "string" && sql.trim())
      .slice(0, 5).map(({ sql, title }) => ({ sql, description: title, sqlOnly: true })),
  };
}

export function createGenieOne(env, { fetcher = fetch, token = getToken } = {}) {
  const host = new URL(env.GENIE_ONE_WORKSPACE_HOST);
  if (host.protocol !== "https:" || host.username || host.password || !/^\d+$/.test(env.DATABRICKS_WORKSPACE_ID ?? "")) {
    throw new Error("Genie One workspace configuration is invalid");
  }
  const endpoint = new URL("/ai-gateway/mcp-services/system.ai.genie_one_mcp", host);
  endpoint.searchParams.set("o", env.DATABRICKS_WORKSPACE_ID);
  let session;
  let protocol;
  let requestId = 0;

  async function rpc(method, params, notify = false) {
    const id = notify ? undefined : ++requestId;
    const headers = {
      Authorization: `Bearer ${await token(host.origin, env)}`,
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
    };
    if (session) headers["Mcp-Session-Id"] = session;
    if (protocol) headers["MCP-Protocol-Version"] = protocol;
    const response = await fetcher(endpoint, {
      method: "POST", headers, redirect: "error", signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({ jsonrpc: "2.0", method, params, id }),
    });
    if (!response.ok) throw new Error(`Genie One ${method} returned HTTP ${response.status}`);
    session = response.headers.get("mcp-session-id") ?? session;
    if (notify) return;
    const body = await response.text();
    const reply = response.headers.get("content-type")?.includes("text/event-stream")
      ? body.split(/\r?\n\r?\n/).flatMap((event) => {
        const data = event.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
        try { return [JSON.parse(data)]; } catch { return []; }
      }).find((event) => event?.id === id)
      : JSON.parse(body);
    if (!reply || reply.error || reply.result?.isError) {
      throw new Error(`Genie One ${method} failed (MCP ${reply?.error?.code ?? "tool error"})`);
    }
    return reply.result;
  }

  async function tool(name, args, metadata) {
    if (!protocol) {
      session = undefined;
      const init = await rpc("initialize", {
        protocolVersion: "2025-03-26", capabilities: {},
        clientInfo: { name: "smart-transaction-monitor", version: "1" },
      });
      protocol = init.protocolVersion;
      await rpc("notifications/initialized", undefined, true);
    }
    return decodeTool(await rpc("tools/call", { name, arguments: args, _meta: metadata }));
  }

  return {
    ask(question, conversationId) {
      return tool("genie_ask", {
        question: `${guidance}\n\nUser question: ${question}`,
        conversation_id: conversationId,
      }, { warehouse_id: env.DATABRICKS_WAREHOUSE_ID });
    },
    lookupCancellation(merchant, provider, helpHost) {
      return tool("genie_ask", {
        question: `Use public web search only. In Sweden, find the official cancellation help article for ${provider} (merchant descriptor: ${merchant}). Search the provider help center ${helpHost}. Prefer a Swedish-localized help article. Return its direct HTTPS URL, or say no verified link. Do not query account data, request credentials, sign in, or take any action.`,
      });
    },
    async poll(conversationId, responseId) {
      const args = { conversation_id: conversationId, response_id: responseId };
      try {
        return await tool("genie_poll_response", args);
      } catch (error) {
        if (!protocol || !/HTTP 404$/.test(error.message)) throw error;
        protocol = undefined;
        return tool("genie_poll_response", args);
      }
    },
  };
}
