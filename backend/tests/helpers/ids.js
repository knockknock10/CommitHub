import crypto from 'node:crypto';

export const newObjectId = () => crypto.randomBytes(12).toString('hex');
