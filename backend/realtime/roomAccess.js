import Repository from "../models/repoModel.js";
import PullRequest from "../models/pullRequestModel.js";
import { isValidObjectId } from "../models/prismaModelAdapter.js";
import { canReadRepository } from "../utils/repoAccess.js";

export const normalizeRoomId = (id) => isValidObjectId(id) ? id.toLowerCase() : null;

export const canAccessRepository = async (userId, repoId) => {
    const id = normalizeRoomId(repoId);
    if (!userId || !id) return false;
    try {
        return await canReadRepository(userId, await Repository.findById(id));
    } catch {
        return false;
    }
};

const loadPullRequest = async (prId) => {
    const id = normalizeRoomId(prId);
    if (!id) return null;
    return PullRequest.findById(id);
};

export const canAccessPullRequest = async (userId, prId) => {
    try {
        const pr = await loadPullRequest(prId);
        if (!pr || !await canAccessRepository(userId, pr.repository)) return false;
        return !pr.sourceRepository || await canAccessRepository(userId, pr.sourceRepository);
    } catch {
        return false;
    }
};

// Revalidate before each repository event, rather than trusting a room join
// indefinitely. A failed lookup drops the event; no stale grant is cached.
export const emitRepositoryEvent = async (io, repoId, event, payload, prId = payload.pullRequestId) => {
    const id = normalizeRoomId(repoId);
    if (!id) return;
    const room = `repo:${id}`;
    try {
        const sockets = await io.in(room).fetchSockets();
        if (!sockets.length) return;

        let pr = null;
        if (prId !== undefined && prId !== null) {
            pr = await loadPullRequest(prId);
            if (!pr || normalizeRoomId(pr.repository) !== id) return;
        }

        // Several connections belonging to one user share a lookup only
        // within this event. No authorization result survives to the next event.
        const access = new Map();
        const authorize = async (userId) => {
            const target = await canAccessRepository(userId, id);
            const source = target && (!pr?.sourceRepository ||
                await canAccessRepository(userId, pr.sourceRepository));
            return { target, source };
        };
        await Promise.all(sockets.map(async (socket) => {
            const userId = socket.data.userId;
            if (!access.has(userId)) access.set(userId, authorize(userId));
            const { target, source } = await access.get(userId);
            if (!target) {
                await socket.leave(room);
                if (pr) await socket.leave(`pr:${normalizeRoomId(prId)}`);
                return;
            }
            if (!source) {
                await socket.leave(`pr:${normalizeRoomId(prId)}`);
                return;
            }
            // A local socket may have left while authorization was running.
            if (socket.rooms.has(room)) socket.emit(event, payload);
        }));
    } catch {
        // Realtime delivery is best-effort; never fall back to broadcasting
        // an event whose recipients could not be authorized.
    }
};
