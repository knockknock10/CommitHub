import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createCorsPolicy } from "../utils/corsPolicy.js";

describe("CORS origin configuration", () => {
    it("requires an explicit production allowlist", () => {
        for (const origins of [undefined, "", "  "]) {
            assert.throws(() => createCorsPolicy({ origins }), /CORS_ORIGIN is required/);
        }
    });

    it("normalizes origins and tolerates duplicates", () => {
        const policy = createCorsPolicy({
            origins: " HTTPS://Trusted.Example:443/, https://trusted.example, http://localhost:5173/ "
        });
        assert.equal(policy.isAllowed("https://trusted.example"), true);
        assert.equal(policy.isAllowed("http://localhost:5173"), true);
        assert.equal(policy.isAllowed("https://untrusted.example"), false);
    });

    it("rejects malformed and wildcard entries without revealing their values", () => {
        const invalid = [
            "*", "https://*.example", "null", "not-an-origin", "ftp://example.com",
            "https:example.com", "https://user:private-token@example.com", "https://@example.com",
            "https://example.com/path", "https://example.com/?", "https://example.com/#",
            "https://example.com\\path", "https://exam ple.com",
            "https://example.com,", ",https://example.com", "https://example.com,,https://other.example"
        ];
        for (const origins of invalid) {
            for (const isProduction of [true, false]) {
                assert.throws(() => createCorsPolicy({ origins, isProduction }), (error) => {
                    assert.match(error.message, /^CORS_ORIGIN must contain only HTTP\(S\) origins/);
                    assert.equal(error.message.includes(origins), false);
                    return true;
                });
            }
        }
    });

    it("does not implicitly trust Netlify sites or deploy previews", () => {
        const policy = createCorsPolicy({ origins: "https://trusted.example" });
        assert.equal(policy.isAllowed("https://commit-hub.netlify.app"), false);
        assert.equal(policy.isAllowed("https://deploy-preview-267--commit-hub.netlify.app"), false);
    });

    it("permits local development only when no explicit list is configured", () => {
        const permissive = createCorsPolicy({ isProduction: false });
        assert.equal(permissive.isAllowed("http://localhost:5173"), true);
        const restricted = createCorsPolicy({ origins: "https://trusted.example", isProduction: false });
        assert.equal(restricted.isAllowed("http://localhost:5173"), false);
        assert.equal(restricted.isAllowed("https://trusted.example"), true);
    });

    it("allows Origin-less clients without accepting the literal null origin", () => {
        const policy = createCorsPolicy({ origins: "https://trusted.example" });
        assert.equal(policy.isAllowed(undefined), true);
        assert.equal(policy.isAllowed("null"), false);
        assert.equal(policy.isAllowed(""), false);
    });

    it("refuses production startup before connecting to a database on invalid configuration", () => {
        for (const origins of ["", "https://user:private-token@example.com"]) {
            const child = spawnSync(process.execPath, ["server.js"], {
                cwd: fileURLToPath(new URL("..", import.meta.url)),
                env: {
                    ...process.env,
                    NODE_ENV: "production",
                    CORS_ORIGIN: origins,
                    DATABASE_URL: "postgresql://unused:unused@127.0.0.1:1/unused",
                    JWT_SECRET: "test-only-secret",
                    POSTGRES_CUTOVER_ENABLED: "true"
                },
                encoding: "utf8",
                timeout: 10000
            });
            assert.ifError(child.error);
            assert.equal(child.status, 1);
            const output = child.stdout + child.stderr;
            assert.match(output, /CORS_ORIGIN/);
            assert.doesNotMatch(output, /private-token|PostgreSQL Connected|Server running|ECONNREFUSED/);
        }
    });
});
