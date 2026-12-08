import 'dotenv/config';
import { spawnSync } from 'node:child_process';

if (process.env.POSTGRES_CUTOVER_ENABLED !== 'true') {
    console.log('POSTGRES_CUTOVER_ENABLED is not true; skipping automatic production migrations.');
    process.exit(0);
}

const result = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
    stdio: 'inherit',
    env: process.env
});

if (result.error) {
    console.error('Unable to start Prisma migrations:', result.error.message);
    process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);

if (process.env.DEMO_SEED_ENABLED === 'true') {
    if (!process.env.DEMO_SEED_PASSWORD) {
        console.warn('DEMO_SEED_ENABLED is true but DEMO_SEED_PASSWORD is missing; skipping optional demo seeding.');
    } else {
        // Repository files live on local disk, so the content seed runs on every start.
        for (const script of ['scripts/seed-demo.js', 'scripts/seed-demo-content.js']) {
            const seed = spawnSync(process.execPath, [script], { stdio: 'inherit', env: process.env });
            if (seed.error) {
                console.error(`Unable to start ${script}:`, seed.error.message);
                if (script === 'scripts/seed-demo.js') process.exit(1);
                console.error('Demo repository content is optional; continuing startup.');
                continue;
            }
            if (seed.status !== 0) {
                if (script === 'scripts/seed-demo.js') process.exit(seed.status ?? 1);
                console.error(`${script} exited with ${seed.status}; continuing startup.`);
            }
        }
    }
}
