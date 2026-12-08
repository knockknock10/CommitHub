const NETLIFY_COMMIT_HUB_ORIGIN = /^https:\/\/(?:deploy-preview-\d+--)?commit-hub\.netlify\.app$/;

export const isAllowedCorsOrigin = (origin, {
    configuredOrigins = [],
    isProduction = true
} = {}) => {
    if (!origin) return true;
    if (configuredOrigins.length > 0) {
        return configuredOrigins.includes(origin) || (isProduction && NETLIFY_COMMIT_HUB_ORIGIN.test(origin));
    }
    return !isProduction || NETLIFY_COMMIT_HUB_ORIGIN.test(origin);
};
