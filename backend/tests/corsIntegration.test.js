import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFile } from "node:fs/promises";
import express from "express";
import cors from "cors";
import { createCorsPolicy } from "../utils/corsPolicy.js";
import { globalErrorHandler } from "../middleware/errorHandler.js";

// No database operations are needed to test transport admission or missing JWTs.
process.env.DATABASE_URL ||= "postgresql://unused:unused@127.0.0.1:1/unused";
const { setupRealtime } = await import("../realtime/server.js");

describe("HTTP and Socket.IO origin enforcement", () => {
    const allowedOrigin = "https://trusted.example";
    const deniedOrigin = "https://untrusted.example";
    let server, io, baseUrl;
    let handledRequests = 0;

    before(async () => {
        const policy = createCorsPolicy({ origins: allowedOrigin });
        const app = express();
        app.use(cors(policy.corsOptions));
        app.get("/", (req, res) => {
            handledRequests++;
            res.json({ ok: true });
        });
        app.use(globalErrorHandler);
        server = http.createServer(app);
        io = setupRealtime(server, policy);
        server.listen(0, "127.0.0.1");
        await new Promise((resolve) => server.once("listening", resolve));
        baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    after(async () => {
        server.closeAllConnections();
        await new Promise((resolve) => io.close(resolve));
    });

    it("allows credentialed HTTP requests and preflights only for configured origins", async () => {
        const response = await fetch(baseUrl, {
            headers: { Origin: allowedOrigin, Cookie: "test-session=value" }
        });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("access-control-allow-origin"), allowedOrigin);
        assert.equal(response.headers.get("access-control-allow-credentials"), "true");
        await response.text();

        const preflight = await fetch(baseUrl, {
            method: "OPTIONS",
            headers: {
                Origin: allowedOrigin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization,content-type"
            }
        });
        assert.equal(preflight.status, 204);
        assert.equal(preflight.headers.get("access-control-allow-origin"), allowedOrigin);
        assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");

        const beforeRequest = handledRequests;
        for (const method of ["GET", "OPTIONS"]) {
            const denied = await fetch(baseUrl, { method, headers: { Origin: deniedOrigin } });
            assert.equal(denied.status, 403);
            assert.equal(denied.headers.get("access-control-allow-origin"), null);
            assert.equal(denied.headers.get("access-control-allow-credentials"), null);
            assert.equal((await denied.json()).message, "Origin is not allowed");
        }
        assert.equal(handledRequests, beforeRequest);
    });

    it("preserves requests without an Origin header", async () => {
        const response = await fetch(baseUrl);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("access-control-allow-origin"), null);
        await response.text();
    });

    it("restricts polling handshakes and still requires Socket.IO authentication", async () => {
        const endpoint = `${baseUrl}/socket.io/?EIO=4&transport=polling`;
        const allowed = await fetch(endpoint, { headers: { Origin: allowedOrigin } });
        assert.equal(allowed.status, 200);
        assert.equal(allowed.headers.get("access-control-allow-origin"), allowedOrigin);
        assert.equal(allowed.headers.get("access-control-allow-credentials"), "true");
        const handshake = await allowed.text();
        assert.equal(handshake[0], "0");
        const { sid } = JSON.parse(handshake.slice(1));

        const connect = await fetch(`${endpoint}&sid=${sid}`, {
            method: "POST", headers: { Origin: allowedOrigin, "Content-Type": "text/plain" }, body: "40"
        });
        assert.equal(connect.status, 200);
        await connect.text();
        const auth = await fetch(`${endpoint}&sid=${sid}`, { headers: { Origin: allowedOrigin } });
        assert.match(await auth.text(), /44\{"message":"Authentication failed"\}/);

        const denied = await fetch(endpoint, { headers: { Origin: deniedOrigin } });
        assert.equal(denied.status, 400);
        assert.equal(denied.headers.get("access-control-allow-origin"), null);
        assert.equal(denied.headers.get("access-control-allow-credentials"), null);
        assert.doesNotMatch(await denied.text(), /sid|trusted\.example/);
    });

    it("restricts direct WebSocket upgrades as well as polling", async () => {
        const upgrade = (origin) => new Promise((resolve, reject) => {
            const request = http.request(`${baseUrl}/socket.io/?EIO=4&transport=websocket`, {
                headers: {
                    Origin: origin,
                    Connection: "Upgrade",
                    Upgrade: "websocket",
                    "Sec-WebSocket-Version": "13",
                    "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ=="
                }
            });
            request.once("upgrade", (response, socket) => {
                socket.destroy();
                resolve(response.statusCode);
            });
            request.once("response", (response) => {
                response.resume();
                resolve(response.statusCode);
            });
            request.once("error", reject);
            request.setTimeout(3000, () => request.destroy(new Error("WebSocket handshake timed out")));
            request.end();
        });
        assert.equal(await upgrade(allowedOrigin), 101);
        assert.equal(await upgrade(deniedOrigin), 400);
    });
});

// Guard the production entry point as well as the transport behavior above.
it("wires the same configured policy into both production transports", async () => {
    const source = await readFile(new URL("../server.js", import.meta.url), "utf8");
    assert.match(source, /app\.use\(cors\(config\.corsPolicy\.corsOptions\)\)/);
    assert.match(source, /setupRealtime\(httpServer,\s*config\.corsPolicy\)/);
});
