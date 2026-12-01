import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);
let managedToken;

export async function getToken(host, env) {
  if (!env.DATABRICKS_CLIENT_ID || !env.DATABRICKS_CLIENT_SECRET) {
    throw new Error("Databricks OAuth client credentials are missing");
  }
  if (managedToken?.expiresAt > Date.now()) return managedToken.token;

  const credentials = Buffer.from(`${env.DATABRICKS_CLIENT_ID}:${env.DATABRICKS_CLIENT_SECRET}`).toString("base64");
  const response = await fetch(`${host}/oidc/v1/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}` },
    body: new URLSearchParams({ grant_type: "client_credentials", scope: "all-apis" }),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Databricks OAuth returned HTTP ${response.status}`);
  const { access_token, expires_in } = await response.json();
  if (!access_token) throw new Error("Databricks OAuth returned no access token");
  managedToken = { token: access_token, expiresAt: Date.now() + (Number(expires_in) - 60) * 1000 };
  return access_token;
}

export async function connectToDatabricks(env = process.env) {
  const warehouseId = env.DATABRICKS_WAREHOUSE_ID;
  if (!warehouseId) throw new Error("The Databricks SQL warehouse ID is missing");

  if (!env.DATABRICKS_APP_PORT && env.DATABRICKS_CONFIG_PROFILE) {
    return {
      warehouseId,
      async request(path, options = {}) {
        const args = ["api", options.method === "POST" ? "post" : "get", path,
          "--profile", env.DATABRICKS_CONFIG_PROFILE, "--output", "json"];
        if (options.body) args.push("--json", options.body);
        try {
          const { stdout } = await exec("databricks", args, { timeout: 60_000, maxBuffer: 26 * 1024 * 1024 });
          return JSON.parse(stdout);
        } catch {
          throw new Error("The local Databricks CLI SQL request failed. Check profile login and warehouse access.");
        }
      },
    };
  }

  const workspaceHost = env.DATABRICKS_HOST?.trim();
  if (!workspaceHost) throw new Error("The Databricks workspace host is missing");
  let host;
  try {
    host = new URL(workspaceHost.includes("://") ? workspaceHost : `https://${workspaceHost}`);
  } catch {
    throw new Error("The Databricks workspace host is invalid");
  }
  if (host.protocol !== "https:" || host.username || host.password ||
      host.pathname !== "/" || host.search || host.hash) {
    throw new Error("A Databricks HTTPS workspace host is required");
  }
  const token = await getToken(host.origin, env);
  return {
    warehouseId,
    async request(path, options = {}) {
      const response = await fetch(`${host.origin}${path}`, {
        ...options,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) throw new Error(`Databricks API returned HTTP ${response.status}`);
      return response.json();
    },
  };
}
