import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ISSUE_LABELS as backendLabels } from "../constants/issueLabels.js";
import { ISSUE_LABELS as frontendLabels } from "../../commithub-frontend/src/constants/issueLabels.js";

describe("issue label contract", () => {
    it("keeps the frontend choices identical to the backend allowlist", () => {
        assert.deepEqual(frontendLabels, backendLabels);
    });
});
