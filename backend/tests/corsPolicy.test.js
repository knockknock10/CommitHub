import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isAllowedCorsOrigin } from "../utils/corsPolicy.js";

describe("production CORS origin policy", () => {
    it("allows explicitly configured origins", () => {
        assert.equal(isAllowedCorsOrigin("https://knockknock10.github.io", {
            configuredOrigins: ["https://knockknock10.github.io"]
        }), true);
    });

    it("allows the Branchline Netlify site and its deploy previews", () => {
        assert.equal(isAllowedCorsOrigin("https://commit-hub.netlify.app"), true);
        assert.equal(isAllowedCorsOrigin("https://deploy-preview-267--commit-hub.netlify.app"), true);
    });

    it("rejects unrelated Netlify sites and insecure origins in production", () => {
        assert.equal(isAllowedCorsOrigin("https://attacker.netlify.app"), false);
        assert.equal(isAllowedCorsOrigin("http://commit-hub.netlify.app"), false);
    });


    it("keeps configured origins restrictive in non-production environments", () => {
        assert.equal(isAllowedCorsOrigin("http://localhost:5173", {
            configuredOrigins: ["https://trusted.example"],
            isProduction: false
        }), false);
        assert.equal(isAllowedCorsOrigin("https://trusted.example", {
            configuredOrigins: ["https://trusted.example"],
            isProduction: false
        }), true);
    });

    it("allows requests without an Origin header and permits development origins", () => {
        assert.equal(isAllowedCorsOrigin(undefined), true);
        assert.equal(isAllowedCorsOrigin("http://localhost:5173", { isProduction: false }), true);
    });
});
