import { connectDB } from "./connection.js";
import { User } from "../models/userModel.js";
import { Exchange } from "../models/exchangeModel.js";
import { Selection } from "../models/selectionModel.js";
import { Session } from "../models/sessionModel.js";
import { users as sampleUsers, exchanges as sampleExchanges } from "../data/sampleData.js";

/**
 * Conecta, crea los índices y carga los datos de ejemplo si hace falta.
 * @param {string} [uri] URI de MongoDB (los tests pasan una en memoria).
 */
export async function initDatabase(uri) {
    await connectDB(uri);
    await Promise.all([User, Exchange, Selection, Session].map((model) => model.syncIndexes()));

    if (await User.estimatedDocumentCount() === 0) {
        await User.create(sampleUsers); // create (no insertMany) para que el hook pre("save") cifre la contraseña
        console.log(`Cargados ${sampleUsers.length} usuarios de ejemplo.`);
    }

    if (await Exchange.estimatedDocumentCount() === 0) {
        await Exchange.create(sampleExchanges);
        console.log(`Cargados ${sampleExchanges.length} intercambios de ejemplo.`);
    }
}
