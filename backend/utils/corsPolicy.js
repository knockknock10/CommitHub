import { AppError } from "../middleware/errorHandler.js";

export const createCorsPolicy = ({ origins = "", isProduction = true } = {}) => {
    if (!origins.trim() && isProduction) {
        throw new Error("CORS_ORIGIN is required in production.");
    }

    const allowedOrigins = new Set();
    if (origins.trim()) {
        for (const entry of origins.split(",")) {
            const origin = entry.trim();
            try {
                const url = new URL(origin);
                if (!/^https?:\/\/[^/?#@\\\s]+\/?$/i.test(origin) ||
                    origin.includes("*") || url.username || url.password) {
                    throw new Error("Invalid origin");
                }
                allowedOrigins.add(url.origin);
            } catch {
                throw new Error("CORS_ORIGIN must contain only HTTP(S) origins without credentials, paths, queries, fragments, or wildcards.");
            }
        }
    }

    // CLI and server-to-server requests may omit Origin; authentication still applies.
    const isAllowed = (origin) => origin === undefined ||
        (allowedOrigins.size === 0 && !isProduction) || allowedOrigins.has(origin);

    return {
        isAllowed,
        corsOptions: {
            origin: (origin, callback) => isAllowed(origin)
                ? callback(null, true)
                : callback(new AppError("Origin is not allowed", 403)),
            credentials: true,
            methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allowedHeaders: ["Content-Type", "Authorization"]
        }
    };
};
