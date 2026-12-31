import dotenv from "dotenv";
import { createCorsPolicy } from "../utils/corsPolicy.js";

dotenv.config();

const config = {
    port: Number(process.env.PORT) || 5001,
    jwtSecret: process.env.JWT_SECRET,
    nodeEnv: process.env.NODE_ENV || "development",
    isProduction: process.env.NODE_ENV === "production",
    corsPolicy: createCorsPolicy({
        origins: process.env.CORS_ORIGIN,
        isProduction: process.env.NODE_ENV === "production"
    }),
};

export default config;
