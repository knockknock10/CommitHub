const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'postgres']);
const REQUIRED_DATABASE_NAME = 'commithub_test';

export function assertDisposableTestDatabase() {
    if (process.env.NODE_ENV !== 'test') {
        throw new Error('Database-reset and verification helpers may only run with NODE_ENV=test.');
    }
    const configuredUrl = process.env.DATABASE_URL;
    const testUrl = process.env.TEST_DATABASE_URL;
    if (!configuredUrl || !testUrl) {
        throw new Error('Set both DATABASE_URL and TEST_DATABASE_URL to the dedicated local commithub_test database.');
    }
    let configured;
    let test;
    try {
        configured = new URL(configuredUrl);
        test = new URL(testUrl);
    } catch {
        throw new Error('DATABASE_URL and TEST_DATABASE_URL must be valid PostgreSQL URLs.');
    }
    const normalize = (url) => {
        url.hash = '';
        return url.toString();
    };
    if (normalize(configured) !== normalize(test)) {
        throw new Error('DATABASE_URL must exactly match TEST_DATABASE_URL before test database operations.');
    }
    const databaseName = decodeURIComponent(test.pathname.replace(/^\//, ''));
    if (databaseName !== REQUIRED_DATABASE_NAME) {
        throw new Error('Refusing database operation: expected database ' + REQUIRED_DATABASE_NAME + ', got ' + (databaseName || '(empty)') + '.');
    }
    const hostname = test.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!LOOPBACK_HOSTS.has(hostname)) {
        throw new Error('Refusing database operation on non-local host ' + hostname + '; tests must use an isolated local PostgreSQL instance.');
    }
    return { databaseName, hostname };
}
