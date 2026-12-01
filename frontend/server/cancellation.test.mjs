import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import { cancellationProvider, verifiedCancellation } from "./cancellation.mjs";
import { createGenieHandler } from "./genie.mjs";

test("only exact known descriptors and the corresponding official help paths are trusted", () => {
  assert.equal(cancellationProvider("MAX"), undefined);
  assert.equal(cancellationProvider("NETFLIX BOOK STORE"), undefined);
  const netflix = cancellationProvider(" netflix.com ");
  assert.equal(verifiedCancellation(netflix, "[Help](https://help.netflix.com/sv/node/407?tracking=1)").url, netflix.url);
  for (const url of [
    "https://help.netflix.com.evil.example/sv/node/407",
    "https://help.netflix.com/sv/node/4070",
    "https://evil@help.netflix.com/sv/node/407",
    "https://support.spotify.com/se/article/cancel-premium/",
    "https://www.netflix.com/cancelplan",
    "http://help.netflix.com/sv/node/407",
  ]) assert.equal(verifiedCancellation(netflix, url), null);
});

test("cancellation returns only verified guidance, supports polling and keeps unknown merchants off MCP", async () => {
  let upstreamCalls = 0;
  const handler = createGenieHandler({
    env: { GENIE_ONE_WORKSPACE_HOST: "https://workspace.example" },
    cancellation: true,
    one: () => ({
      async lookupCancellation(merchant, name, host) {
        upstreamCalls++;
        assert.deepEqual([merchant, name, host], ["SPOTIFY", "Spotify", "support.spotify.com"]);
        return { status: "in_progress", conversation_id: "c", response_id: "r" };
      },
      async poll(conversation, response) {
        assert.deepEqual([conversation, response], ["c", "r"]);
        return { status: "completed", final_answer: "[Spotify help](https://support.spotify.com/se/article/cancel-premium/)" };
      },
    }),
  });
  async function send(user, body, chatId) {
    const req = Readable.from(body ? [JSON.stringify(body)] : []);
    req.method = body ? "POST" : "GET";
    req.headers = { "x-forwarded-user": user, "content-type": "application/json" };
    const reply = {};
    const url = new URL("https://app/api/cancellation");
    if (chatId) url.searchParams.set("chat", chatId);
    await handler(req, {
      writeHead(status) { reply.status = status; },
      end(value) { reply.data = JSON.parse(value); },
    }, url);
    return reply;
  }
  assert.equal((await send("", { merchant: "SPOTIFY" })).status, 401);
  assert.deepEqual(await send("user", { merchant: "MAX" }), { status: 200, data: { cancellation: null } });
  assert.equal(upstreamCalls, 0);
  const start = await send("user", { merchant: "SPOTIFY" });
  assert.equal(start.status, 202);
  assert.equal((await send("other", null, start.data.chatId)).status, 404);
  const result = await send("user", null, start.data.chatId);
  assert.deepEqual(result, { status: 200, data: { cancellation: cancellationProvider("SPOTIFY") } });
});

test("verified public guidance is reused for ten minutes without sliding expiry or bypassing sign-in", async () => {
  let now = 0;
  let calls = 0;
  let answer = cancellationProvider("SPOTIFY").url;
  const handler = createGenieHandler({
    env: { GENIE_ONE_WORKSPACE_HOST: "https://workspace.example" }, cancellation: true, clock: () => now,
    one: () => ({
      async lookupCancellation() {
        calls++;
        return { status: "completed", conversation_id: `c${calls}`, response_id: "r", final_answer: answer };
      },
    }),
  });
  async function send(user = "user", merchant = "SPOTIFY") {
    const req = Readable.from([JSON.stringify({ merchant })]);
    req.method = "POST";
    req.headers = { "x-forwarded-user": user, "content-type": "application/json" };
    const reply = {};
    await handler(req, {
      writeHead(status) { reply.status = status; }, end(value) { reply.data = JSON.parse(value); },
    }, new URL("https://app/api/cancellation"));
    return reply;
  }
  assert.equal((await send()).data.cancellation.url, answer);
  assert.equal(calls, 1);
  now = 9 * 60_000;
  assert.equal((await send("another-user", " spotify ")).data.cancellation.url, answer);
  assert.equal(calls, 1);
  assert.equal((await send("")).status, 401);
  assert.equal((await send("user", "NETFLIX BOOK STORE")).data.cancellation, null);
  assert.equal(calls, 1);
  now = 10 * 60_000;
  answer = "https://support.spotify.com.evil.example/se/article/cancel-premium/";
  assert.equal((await send()).data.cancellation, null);
  assert.equal(calls, 2);
  assert.equal((await send()).data.cancellation, null);
  assert.equal(calls, 3); // Unverified results never populate the cache.
});

test("polling cannot keep verified cancellation guidance alive beyond its fixed TTL", async () => {
  let now = 0;
  const handler = createGenieHandler({
    env: { GENIE_ONE_WORKSPACE_HOST: "https://workspace.example" }, cancellation: true, clock: () => now,
    one: () => ({
      async lookupCancellation() { return { status: "in_progress", conversation_id: "c", response_id: "r" }; },
      async poll() { return { status: "completed", final_answer: cancellationProvider("SPOTIFY").url }; },
    }),
  });
  async function send(chatId) {
    const req = Readable.from(chatId ? [] : [JSON.stringify({ merchant: "SPOTIFY" })]);
    req.method = chatId ? "GET" : "POST";
    req.headers = { "x-forwarded-user": "user", "content-type": "application/json" };
    const reply = {};
    const url = new URL("https://app/api/cancellation");
    if (chatId) url.searchParams.set("chat", chatId);
    await handler(req, { writeHead(status) { reply.status = status; }, end(value) { reply.data = JSON.parse(value); } }, url);
    return reply;
  }
  const start = await send();
  assert.equal((await send(start.data.chatId)).status, 200);
  now = 10 * 60_000;
  assert.equal((await send(start.data.chatId)).status, 410);
});
