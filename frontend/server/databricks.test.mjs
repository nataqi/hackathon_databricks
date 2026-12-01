import assert from "node:assert/strict";
import { test } from "node:test";
import { connectToDatabricks } from "./databricks.mjs";

test("App runtime uses HTTPS and service-principal OAuth with a bare workspace hostname", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith("/oidc/v1/token")) {
      assert.equal(url, "https://workspace.example/oidc/v1/token");
      assert.equal(options.body.get("grant_type"), "client_credentials");
      assert.match(options.headers.Authorization, /^Basic /);
      return Response.json({ access_token: "mock-token", expires_in: 3600 });
    }
    assert.equal(url, "https://workspace.example/api/2.0/sql/statements");
    assert.equal(options.headers.Authorization, "Bearer mock-token");
    return Response.json({ status: { state: "SUCCEEDED" } });
  });
  const { warehouseId, request } = await connectToDatabricks({
    DATABRICKS_APP_PORT: "8000",
    DATABRICKS_HOST: "workspace.example",
    DATABRICKS_CONFIG_PROFILE: "local-profile",
    DATABRICKS_WAREHOUSE_ID: "warehouse",
    DATABRICKS_CLIENT_ID: "mock-client",
    DATABRICKS_CLIENT_SECRET: "mock-secret",
  });
  assert.equal(warehouseId, "warehouse");
  assert.equal((await request("/api/2.0/sql/statements")).status.state, "SUCCEEDED");
  assert.equal(fetchMock.mock.callCount(), 2);
});
