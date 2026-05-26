import assert from "node:assert/strict";
import { createServer } from "node:net";
import test from "node:test";
import pkg from "../package.json" with { type: "json" };
import { startHttpServer, type HttpOptions } from "../src/http.js";

test("GET /healthz returns daemon liveness metadata", async () => {
  const port = await freePort();
  const startedBeforeRequest = Date.now();
  const handle = await startHttpServer({
    port,
    vault: { size: () => 0 },
    search: {},
    telemetry: {},
    version: pkg.version,
    toolDeps: {
      vault: {},
      search: {},
      telemetry: {},
      vaultPath: "",
    },
    documentWriteEnabled: false,
  } as unknown as HttpOptions);

  try {
    assert.equal(handle.port, port);

    const response = await fetch(`http://127.0.0.1:${port}/healthz`);
    const body = await response.json() as {
      status: string;
      version: string;
      uptime_seconds: number;
      started_at: string;
    };

    assert.equal(response.status, 200);
    assert.equal(body.status, "ok");
    assert.equal(body.version, pkg.version);
    assert.equal(typeof body.uptime_seconds, "number");
    assert.ok(body.uptime_seconds >= 0);
    assert.ok(Date.parse(body.started_at) >= startedBeforeRequest - 1000);
  } finally {
    await handle.close();
  }
});

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === "object") {
          resolve(address.port);
          return;
        }
        reject(new Error("failed to allocate test port"));
      });
    });
  });
}
