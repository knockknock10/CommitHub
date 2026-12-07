import express from 'express';
import prisma from '../config/prisma.js';

export function createHealthRouter(database = prisma, logger = console) {
    const router = express.Router();

    router.get('/', (req, res) => {
        res.status(200).json({
            status: 'ok',
            timestamp: new Date().toISOString()
        });
    });

    router.get('/ready', async (req, res) => {
        try {
            await database.$queryRaw`SELECT 1`;
            res.status(200).json({
                status: 'ready',
                database: 'connected',
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            logger.error('Readiness check failed:', error);
            res.status(503).json({
                status: 'not ready',
                database: 'disconnected',
                timestamp: new Date().toISOString()
            });
        }
    });

    return router;
}

export default createHealthRouter();
