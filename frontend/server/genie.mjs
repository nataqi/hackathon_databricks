import { randomUUID } from "node:crypto";
import { connectToDatabricks } from "./databricks.mjs";
import { createGenieOne, genieOneAnswer } from "./genie-one.mjs";
import { cancellationProvider, verifiedCancellation } from "./cancellation.mjs";

const cancellationCacheLifetime = 10 * 60_000;
const sessionLifetime = 30 * 60_000;
const pendingStates = new Set([
  "SUBMITTED", "FETCHING_METADATA", "FILTERING_CONTEXT", "ASKING_AI", "PENDING_WAREHOUSE", "EXECUTING_QUERY",
]);

function json(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

async function readQuestion(req, cancellation) {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json") return null;
  let body = "";
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    body += chunk;
    if (Buffer.byteLength(body) > 8192) {
      req.resume();
      return null;
    }
  }
  try {
    const data = JSON.parse(body);
    const raw = cancellation ? data?.merchant : data?.question;
    const question = typeof raw === "string" ? raw.trim() : "";
    if (!question || question.length > (cancellation ? 120 : 1000)) return null;
    if (data.chatId != null && typeof data.chatId !== "string") return null;
    return { question, chatId: data.chatId };
  } catch {
    return null;
  }
}

async function readAnswer(request, path, attachments) {
  const text = [];
  const queries = [];
  for (const attachment of attachments.slice(0, 10)) {
    if (attachment.text?.content?.trim()) text.push(attachment.text.content);
    if (!attachment.query?.query) continue;
    const query = { sql: attachment.query.query, description: attachment.query.description };
    if (attachment.attachment_id) {
      try {
        const { statement_response: result } = await request(
          `${path}/attachments/${encodeURIComponent(attachment.attachment_id)}/query-result`,
        );
        if (result?.status?.state !== "SUCCEEDED" || !result.manifest?.schema?.columns) {
          query.resultUnavailable = true;
        } else {
          query.columns = result.manifest.schema.columns.map(({ name }) => name);
          const rows = result.result?.data_array ?? [];
          query.rows = rows.slice(0, 20);
          query.limited = Boolean(result.manifest.truncated || rows.length > 20 ||
            result.result?.next_chunk_index != null);
        }
      } catch (error) {
        console.error("Genie query result unavailable:", error.message);
        query.resultUnavailable = true;
      }
    } else {
      query.resultUnavailable = true;
    }
    queries.push(query);
  }
  return { text: text.join("\n\n"), queries };
}

export function createGenieHandler({ env = process.env, connect = connectToDatabricks, one = createGenieOne, cancellation = false, clock = Date.now } = {}) {
  const sessions = new Map();
  const cancellationCache = new Map();
  const useOne = cancellation || env.ASK_AI_BACKEND === "genie-one";
  return async (req, res, url) => {
    if (req.method !== "GET" && req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return json(res, 405, { error: "Method not allowed." });
    }
    const user = req.headers["x-forwarded-user"];
    if (typeof user !== "string" || !user) return json(res, 401, { error: "Sign in to ask Genie." });
    if (req.method === "GET" && !url.searchParams.has("chat")) {
      if (cancellation) return json(res, 400, { error: "Select a subscription first." });
      return json(res, 200, { user: req.headers["x-forwarded-email"] ?? user, backend: useOne ? "genie-one" : "curated" });
    }
    if (useOne ? !env.GENIE_ONE_WORKSPACE_HOST : !env.DATABRICKS_GENIE_SPACE_ID) {
      return json(res, 503, { error: "Genie is not configured." });
    }
    const now = clock();
    for (const [id, session] of sessions) {
      if (session.expiresAt <= now) sessions.delete(id);
    }
    for (const [key, entry] of cancellationCache) {
      if (entry.expiresAt <= now) cancellationCache.delete(key);
    }
    const body = req.method === "POST" ? await readQuestion(req, cancellation) : null;
    if (req.method === "POST" && (!body || (cancellation && body.chatId != null))) {
      return json(res, 400, { error: cancellation ? "Select a subscription first." : "Enter a question up to 1,000 characters." });
    }
    const provider = cancellation && body ? cancellationProvider(body.question) : undefined;
    if (cancellation && body && !provider) return json(res, 200, { cancellation: null });
    if (provider) {
      const cached = cancellationCache.get(provider.url);
      // Cache only public, allowlisted guidance. Recheck the allowlist without extending TTL.
      const verified = cached && verifiedCancellation(provider, cached.result.url);
      if (verified) return json(res, 200, { cancellation: verified });
    }
    const chatId = req.method === "POST" ? body.chatId ?? randomUUID() : url.searchParams.get("chat");
    let session = sessions.get(chatId);
    if (!session && body && body.chatId == null) {
      if (sessions.size >= 300) return json(res, 503, { error: "Ask AI is busy. Try again shortly." });
      session = { user, provider, expiresAt: now + sessionLifetime };
      sessions.set(chatId, session);
    }
    if (!session || session.user !== user) return json(res, 404, { error: "This chat has expired. Start a new chat." });
    session.expiresAt = now + sessionLifetime;
    if (session.busy) return json(res, 409, { error: "This chat already has a request in progress." });
    if (body && session.messageId && !session.result) return json(res, 409, { error: "Wait for the current answer before sending a follow-up." });
    if (!body && session.result) {
      if (cancellation && session.result.cancellation && session.verifiedUntil <= now) {
        sessions.delete(chatId);
        return json(res, 410, { error: "These instructions need a fresh check. Choose How to cancel again." });
      }
      return json(res, 200, session.result);
    }
    if (!body && !session.messageId) return json(res, 404, { error: "There is no question to check." });

    session.busy = true;
    try {
      if (useOne) {
        session.client ??= one(env);
        const state = !body
          ? await session.client.poll(session.conversationId, session.messageId)
          : provider
            ? await session.client.lookupCancellation(body.question.trim().toUpperCase(), provider.name, new URL(provider.url).hostname)
            : await session.client.ask(body.question, session.conversationId);
        if (body) {
          if (!state.conversation_id || !state.response_id) throw new Error("Genie One did not return conversation and response IDs");
          session.conversationId = state.conversation_id;
          session.messageId = state.response_id;
          session.result = null;
        }
        if (state.status !== "in_progress") {
          const answer = genieOneAnswer(state);
          if (cancellation && state.status === "completed") {
            session.result = { cancellation: verifiedCancellation(session.provider, answer.text) };
            if (session.result.cancellation) {
              session.verifiedUntil = clock() + cancellationCacheLifetime;
              cancellationCache.set(session.provider.url, {
                result: session.result.cancellation, expiresAt: session.verifiedUntil,
              });
            }
          } else if (!cancellation && (state.status === "completed" || (state.status === "incomplete" && answer.text))) {
            session.result = { answer };
          } else {
            const code = String(state.error?.error_code ?? state.error?.code ?? "").match(/^[\w-]{1,100}$/)?.[0];
            console.error("Genie One message ended:", state.status, code ?? "");
            session.result = { error: code?.includes("BUDGET")
              ? "Genie One has reached its usage limit. Contact your Databricks administrator."
              : "Genie One couldn’t complete the answer. Try rephrasing the question." };
          }
        }
        if (body && cancellation && session.result) return json(res, 200, session.result);
        if (body) return json(res, 202, { chatId });
        return session.result ? json(res, 200, session.result) : json(res, 202, { status: "IN_PROGRESS" });
      }
      const { request } = await connect(env);
      const base = `/api/2.0/genie/spaces/${encodeURIComponent(env.DATABRICKS_GENIE_SPACE_ID)}`;
      const conversation = () => `${base}/conversations/${encodeURIComponent(session.conversationId)}`;
      if (body) {
        const message = await request(session.conversationId ? `${conversation()}/messages` : `${base}/start-conversation`, {
          method: "POST",
          body: JSON.stringify({ content: body.question }),
        });
        const conversationId = session.conversationId ?? message.conversation_id ?? message.conversation?.id;
        const messageId = message.message_id ?? message.message?.message_id ?? message.message?.id;
        if (!conversationId || !messageId) throw new Error("Genie did not return conversation and message IDs");
        session.conversationId = conversationId;
        session.messageId = messageId;
        session.result = null;
        return json(res, 202, { chatId });
      }

      const path = `${conversation()}/messages/${encodeURIComponent(session.messageId)}`;
      const message = await request(path);
      if (pendingStates.has(message.status)) return json(res, 202, { status: message.status });
      if (message.status === "COMPLETED") {
        session.result = { answer: await readAnswer(request, path, message.attachments ?? []) };
      } else {
        console.error("Genie message ended:", message.status, message.error?.type ?? "");
        session.result = { error: "Genie couldn’t answer this question. Try rephrasing it." };
      }
      return json(res, 200, session.result);
    } catch (error) {
      if (!session.conversationId) sessions.delete(chatId);
      console.error("Genie request failed:", error.message);
      if (useOne && /MCP -32007|HTTP (401|403)$/.test(error.message)) {
        return json(res, 503, { error: "The app cannot access Genie One. Contact your Databricks administrator." });
      }
      return json(res, 502, { error: "Genie is temporarily unavailable. Try again." });
    } finally {
      session.busy = false;
    }
  };
}
