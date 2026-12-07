import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('production PostgreSQL cutover gate', () => {
    it('refuses production startup until the legacy data import is explicitly enabled', async () => {
        const result = await new Promise((resolve, reject) => {
            const child = spawn(process.execPath, ['server.js'], {
                cwd: backendRoot,
                env: {
                    ...process.env,
                    NODE_ENV: 'production',
                    POSTGRES_CUTOVER_ENABLED: 'false',
                    DATABASE_URL: 'postgresql://unused:unused@127.0.0.1:5432/unused',
                    JWT_SECRET: 'test-only-secret',
                    PORT: '0',
                    CORS_ORIGIN: 'http://localhost'
                },
                stdio: ['ignore', 'pipe', 'pipe']
            });

            let output = '';
            child.stdout.setEncoding('utf8').on('data', (chunk) => { output += chunk; });
            child.stderr.setEncoding('utf8').on('data', (chunk) => { output += chunk; });
            child.once('error', reject);
            child.once('close', (code) => resolve({ code, output }));
        });

        assert.equal(result.code, 1);
        assert.match(result.output, /PostgreSQL production cutover is disabled/);
        assert.doesNotMatch(result.output, /PostgreSQL Connected/);
    });
});
