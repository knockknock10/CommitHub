import { connectTestDB, dropDatabase, disconnectTestDB } from "./helpers/db.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import express from "express";

import User from "../models/userModel.js";
import Repository from "../models/repoModel.js";
import Issue from "../models/issueModel.js";
import issueRoutes from "../routes/issueRoutes.js";

dotenv.config();

const app = express();
app.use(express.json());
app.use("/api/issues", issueRoutes);

let server;
let baseUrl;
let owner;
let author;
let stranger;
let issue;

const tokenFor = (user) => jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET);
const call = (method, id, user, body) =>
    fetch(`${baseUrl}/api/issues/${id}`, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenFor(user)}` },
        ...(body ? { body: JSON.stringify(body) } : {})
    });
const makeUser = async (userName) =>
    User.create({ userName, email: `${userName}@test.com`, password: await bcrypt.hash("password123", 10) });

before(async () => {
    await connectTestDB();
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
    await dropDatabase();
    owner = await makeUser("issueowner");
    author = await makeUser("issueauthor");
    stranger = await makeUser("issuestranger");
    const repository = await Repository.create({ name: "r", visibility: "public", owner: owner._id, branches: ["main"] });
    issue = await Issue.create({ title: "t", description: "d", repository: repository._id, author: author._id });
});

after(async () => {
    await dropDatabase();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await disconnectTestDB();
});

describe("issue edit and delete", () => {
    it("lets the author edit title, description and label", async () => {
        const response = await call("PATCH", issue._id, author, { title: " New ", description: "More", label: "bug" });
        assert.equal(response.status, 200);
        const saved = await Issue.findById(issue._id);
        assert.deepEqual([saved.title, saved.description, saved.label], ["New", "More", "bug"]);
    });

    it("lets the repository owner edit and delete", async () => {
        assert.equal((await call("PATCH", issue._id, owner, { title: "By owner" })).status, 200);
        assert.equal((await call("DELETE", issue._id, owner)).status, 200);
        assert.equal(await Issue.findById(issue._id), null);
    });

    it("rejects blank titles and descriptions", async () => {
        assert.equal((await call("PATCH", issue._id, author, { title: "  " })).status, 400);
        assert.equal((await call("PATCH", issue._id, author, { description: "" })).status, 400);
    });

    it("rejects labels outside the supported set without changing the issue", async () => {
        assert.equal((await call("PATCH", issue._id, author, { label: "pending" })).status, 400);
        assert.equal((await call("PATCH", issue._id, author, { label: "" })).status, 400);
        const saved = await Issue.findById(issue._id);
        assert.equal(saved.label, "bug");
    });

    it("blocks other users from editing or deleting", async () => {
        assert.equal((await call("PATCH", issue._id, stranger, { title: "x" })).status, 403);
        assert.equal((await call("DELETE", issue._id, stranger)).status, 403);
        assert.ok(await Issue.findById(issue._id));
    });
});
