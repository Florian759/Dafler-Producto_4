import "dotenv/config";
import { randomBytes } from "node:crypto";

/**
 * Configuración central de la aplicación.
 * Cada valor se lee del archivo .env (o del entorno) y, si no existe, se usa el valor por defecto.
 */
const config = {
    https: { key: process.env.HTTPS_KEY, cert: process.env.HTTPS_CERT },
    host: process.env.HOST ?? "localhost",
    port: Number(process.env.PORT ?? 4000),
    mongo: {
        uri: process.env.MONGO_URI ?? "mongodb://localhost:27017",
        dbName: process.env.MONGO_DB_NAME ?? "tandemDafler",
        username: process.env.MONGODB_USERNAME || undefined,
        password: process.env.MONGODB_PASSWORD || undefined
    },
    jwt: {
        secret: process.env.JWT_SECRET || randomBytes(32).toString("hex"),
        expiresIn: process.env.JWT_EXPIRES_IN ?? "2h"
    }
};

if (!process.env.JWT_SECRET) {
    console.warn("JWT_SECRET no definido: las sesiones caducarán al reiniciar.");
}

export default config;
