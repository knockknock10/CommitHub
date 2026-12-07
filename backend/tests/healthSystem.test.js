import { connectTestDB, dropDatabase, disconnectTestDB } from "./helpers/db.js";
import {
    after,
    before,
    describe,
    it
} from "node:test";
import assert from "node:assert/strict";
import dotenv from "dotenv";
import express from "express";
import { createHealthRouter } from "../routes/healthRoutes.js";

dotenv.config();


let readinessQuery = async () => [{ "?column?": 1 }];
const readinessLogs = [];
const app = express();
app.get("/", (req, res) => {
    res.send("CommitHub API running");
});
app.use("/api/health", createHealthRouter(
    { $queryRaw: (...args) => readinessQuery(...args) },
    { error: (...args) => readinessLogs.push(args) }
));

let server;
let baseUrl;

before(async () => {
    await connectTestDB();
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await dropDatabase();
    await disconnectTestDB();
});

describe("Health check", () => {
    it("responds 200 on the root endpoint", async () => {
        const response = await fetch(`${baseUrl}/`);
        assert.equal(response.status, 200);
    });

    it("returns a running message", async () => {
        const response = await fetch(`${baseUrl}/`);
        const text = await response.text();
        assert.match(text, /CommitHub API running/i);
    });

    it("returns ready when PostgreSQL responds", async () => {
        readinessQuery = async () => [{ "?column?": 1 }];
        const response = await fetch(`${baseUrl}/api/health/ready`);
        assert.equal(response.status, 200);
        const payload = await response.json();
        assert.equal(payload.status, "ready");
        assert.equal(payload.database, "connected");
    });

    it("returns 503 and logs the cause when PostgreSQL is unavailable", async () => {
        readinessQuery = async () => {
            throw new Error("test database unavailable");
        };
        readinessLogs.length = 0;
        const response = await fetch(`${baseUrl}/api/health/ready`);
        assert.equal(response.status, 503);
        const payload = await response.json();
        assert.equal(payload.status, "not ready");
        assert.equal(payload.database, "disconnected");
        assert.equal(readinessLogs.length, 1);
        assert.equal(readinessLogs[0][0], "Readiness check failed:");
    });
});
