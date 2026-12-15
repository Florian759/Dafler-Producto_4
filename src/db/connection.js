import mongoose from "mongoose";
import config from "../config/index.js";

mongoose.set("strictQuery", true);
mongoose.connection.on("disconnected", () => console.warn("MongoDB desconectado."));
mongoose.connection.on("reconnected", () => console.log("MongoDB reconectado."));

/**
 * Abre la conexión con MongoDB (solo la primera vez).
 * maxPoolSize reutiliza conexiones entre peticiones; con MONGODB_USERNAME se identifica en Atlas.
 * @param {string} [uri] URI de MongoDB (por defecto, la de la configuración).
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDB(uri = config.mongo.uri) {
    if (mongoose.connection.readyState === 1) return mongoose;
    const { dbName, username, password } = config.mongo;
    await mongoose.connect(uri, {
        dbName,
        user: username,
        pass: password,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000
    });
    console.log(`Conectado a MongoDB con Mongoose: ${dbName}`);
    return mongoose;
}

/** Cierra la conexión con MongoDB. */
export function closeDB() {
    return mongoose.disconnect();
}
