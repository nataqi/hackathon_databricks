import assert from "node:assert/strict";
import { test } from "node:test";
import { createGenieOne, genieOneAnswer } from "./genie-one.mjs";

test("Genie One initializes MCP, polls and sends a follow-up in the same conversation", async () => {
  const calls = [];
  const env = {
    GENIE_ONE_WORKSPACE_HOST: "https://workspace.example",
    DATABRICKS_WORKSPACE_ID: "123",
    DATABRICKS_WAREHOUSE_ID: "warehouse",
  };
  const client = createGenieOne(env, {
    token: async (origin) => {
      assert.equal(origin, "https://workspace.example");
      return "mock-oauth";
    },
    fetcher: async (url, options) => {
      assert.equal(url.href, "https://workspace.example/ai-gateway/mcp-services/system.ai.genie_one_mcp?o=123");
      assert.equal(options.headers.Authorization, "Bearer mock-oauth");
      const call = JSON.parse(options.body);
      calls.push(call);
      if (call.method === "initialize") {
        return Response.json({ id: call.id, result: { protocolVersion: "2025-03-26" } }, {
          headers: { "mcp-session-id": "mock-session" },
        });
      }
      assert.equal(options.headers["Mcp-Session-Id"], "mock-session");
      if (call.method === "notifications/initialized") return new Response(null, { status: 202 });
      const polling = call.params.name === "genie_poll_response";
      const result = { id: call.id, result: { structuredContent: {
        status: polling ? "completed" : "in_progress", conversation_id: "c1", response_id: "r1",
        final_answer: "535 SEK per month. [Source](https://example.com) <!-- internal comment -->",
        query_items: [{ sql: "SELECT 535", title: "Total" }],
      } } };
      return new Response(`data: ${JSON.stringify(result)}\n\n`, { headers: { "content-type": "text/event-stream" } });
    },
  });
  const first = await client.ask("How much do I spend?");
  const answer = genieOneAnswer(await client.poll(first.conversation_id, first.response_id));
  assert.equal(answer.text, "535 SEK per month. [Source](https://example.com)");
  assert.deepEqual(answer.queries, [{ sql: "SELECT 535", description: "Total", sqlOnly: true }]);
  await client.ask("And yearly?", first.conversation_id);
  assert.equal(calls.filter(({ method }) => method === "initialize").length, 1);
  assert.equal(calls[2].params.arguments.conversation_id, undefined);
  assert.deepEqual(calls[2].params._meta, { warehouse_id: "warehouse" });
  assert.deepEqual(calls[3].params.arguments, { conversation_id: "c1", response_id: "r1" });
  assert.equal(calls[4].params.arguments.conversation_id, "c1");
  assert.match(calls[4].params.arguments.question, /User question: And yearly\?$/);
});
