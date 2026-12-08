import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { connectTestDB, dropDatabase, disconnectTestDB } from "./helpers/db.js";
import User from "../models/userModel.js";

let user;

before(async () => {
    await connectTestDB();
});

beforeEach(async () => {
    await dropDatabase();
    user = await User.create({
        userName: "adapter-regression",
        email: "adapter-regression@example.test",
        password: "not-used-by-this-test"
    });
});

after(async () => {
    await dropDatabase();
    await disconnectTestDB();
});

describe("Prisma model adapter update compatibility", () => {
    it("keeps an empty findOneAndUpdate payload a true no-op", async () => {
        const originalUpdatedAt = new Date(user.updatedAt).getTime();
        const result = await User.findOneAndUpdate({ _id: user._id }, {}, { new: true });
        const persisted = await User.findById(user._id);

        assert.equal(String(result._id), String(user._id));
        assert.equal(new Date(persisted.updatedAt).getTime(), originalUpdatedAt);
    });

    it("keeps an empty $set payload a true no-op", async () => {
        const originalUpdatedAt = new Date(user.updatedAt).getTime();
        const result = await User.findOneAndUpdate({ _id: user._id }, { $set: {} }, { new: true });
        const persisted = await User.findById(user._id);

        assert.equal(String(result._id), String(user._id));
        assert.equal(new Date(persisted.updatedAt).getTime(), originalUpdatedAt);
    });

    it("maps Mongo-style _id updates to Prisma's id field", async () => {
        const result = await User.findOneAndUpdate(
            { _id: user._id },
            { $set: { _id: user._id } },
            { new: true }
        );

        assert.equal(String(result._id), String(user._id));
    });
});
