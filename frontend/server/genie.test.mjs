import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import { createGenieHandler } from "./genie.mjs";

test("Genie chats isolate users and tabs and reuse the conversation for follow-ups", async () => {
  const calls = [];
  let nextConversation = 0;
  const handler = createGenieHandler({
    env: { DATABRICKS_GENIE_SPACE_ID: "bound-space" },
    connect: async () => ({
      request: async (path, options) => {
        calls.push(path);
        assert.match(path, /^\/api\/2\.0\/genie\/spaces\/bound-space\//);
        if (path.endsWith("start-conversation")) {
          assert.equal(JSON.parse(options.body).content, "What do I spend?");
          return { conversation_id: `conversation-${++nextConversation}`, message_id: "first" };
        }
        if (path.endsWith("/messages")) return { message_id: "follow-up" };
        if (path.endsWith("query-result")) return {
          statement_response: {
            status: { state: "SUCCEEDED" },
            manifest: { schema: { columns: [{ name: "monthly_sek" }] } },
            result: { data_array: [["535.00"]] },
          },
        };
        if (calls.filter((call) => call === path).length === 1) return { status: "FETCHING_METADATA" };
        return { status: "COMPLETED", attachments: [
          { text: { content: "Estimated spending:" } },
          { attachment_id: "result", query: { query: "SELECT SUM(monthly_cost)" } },
        ] };
      },
    }),
  });

  async function send(user, { body, chatId } = {}) {
    const req = Readable.from(body ? [JSON.stringify(body)] : []);
    req.method = body ? "POST" : "GET";
    req.headers = { "x-forwarded-user": user, "content-type": "application/json" };
    const reply = {};
    await handler(req, {
      writeHead(status) { reply.status = status; },
      end(value) { reply.data = JSON.parse(value); },
    }, new URL(chatId ? `https://app/api/genie?chat=${chatId}` : "https://app/api/genie"));
    return reply;
  }

  assert.equal((await send(null)).status, 401);
  const first = await send("viewer-a", { body: { question: "What do I spend?" } });
  const second = await send("viewer-a", { body: { question: "What do I spend?" } });
  const { chatId } = first.data;
  assert.equal(first.status, 202);
  assert.notEqual(chatId, second.data.chatId);
  assert.equal((await send("viewer-b", { chatId })).status, 404);
  assert.equal((await send("viewer-b", { body: { chatId, question: "Follow-up" } })).status, 404);
  assert.equal((await send("viewer-a", { chatId })).status, 202);
  const completed = await send("viewer-a", { chatId });
  assert.equal(completed.data.answer.text, "Estimated spending:");
  assert.deepEqual(completed.data.answer.queries[0].rows, [["535.00"]]);
  assert.equal((await send("viewer-a", { body: { chatId, question: "And yearly?" } })).status, 202);
  assert.match(calls.at(-1), /\/conversations\/conversation-1\/messages$/);
});
