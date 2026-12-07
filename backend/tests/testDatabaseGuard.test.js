import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assertDisposableTestDatabase } from '../config/testDatabaseGuard.js';

const URL = 'postgresql://commithub:test-only@127.0.0.1:5432/commithub_test?schema=public';
const KEYS = ['NODE_ENV', 'DATABASE_URL', 'TEST_DATABASE_URL'];

function withEnvironment(values, callback) {
    const original = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
    for (const key of KEYS) delete process.env[key];
    Object.assign(process.env, values);
    try {
        return callback();
    } finally {
        for (const key of KEYS) {
            if (original[key] === undefined) delete process.env[key];
            else process.env[key] = original[key];
        }
    }
}

describe('disposable test database guard', () => {
    it('accepts the exact named loopback-only test database', () => {
        const result = withEnvironment({
            NODE_ENV: 'test',
            DATABASE_URL: URL,
            TEST_DATABASE_URL: URL
        }, assertDisposableTestDatabase);
        assert.deepEqual(result, { databaseName: 'commithub_test', hostname: '127.0.0.1' });
    });

    it('rejects non-test environments', () => {
        withEnvironment({
            NODE_ENV: 'production',
            DATABASE_URL: URL,
            TEST_DATABASE_URL: URL
        }, () => assert.throws(assertDisposableTestDatabase, /NODE_ENV=test/));
    });

    it('requires a separate TEST_DATABASE_URL', () => {
        withEnvironment({
            NODE_ENV: 'test',
            DATABASE_URL: URL
        }, () => assert.throws(assertDisposableTestDatabase, /both DATABASE_URL and TEST_DATABASE_URL/));
    });

    it('rejects a DATABASE_URL that differs from TEST_DATABASE_URL', () => {
        withEnvironment({
            NODE_ENV: 'test',
            DATABASE_URL: 'postgresql://prod.invalid/commithub',
            TEST_DATABASE_URL: URL
        }, () => assert.throws(assertDisposableTestDatabase, /exactly match/));
    });

    it('rejects database names other than commithub_test', () => {
        const other = 'postgresql://commithub:test-only@127.0.0.1:5432/commithub?schema=public';
        withEnvironment({
            NODE_ENV: 'test',
            DATABASE_URL: other,
            TEST_DATABASE_URL: other
        }, () => assert.throws(assertDisposableTestDatabase, /expected database commithub_test/));
    });

    it('rejects non-local database hosts', () => {
        const remote = 'postgresql://commithub:test-only@prod.neon.tech:5432/commithub_test?schema=public';
        withEnvironment({
            NODE_ENV: 'test',
            DATABASE_URL: remote,
            TEST_DATABASE_URL: remote
        }, () => assert.throws(assertDisposableTestDatabase, /non-local host/));
    });
});
