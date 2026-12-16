import { Selection } from "../models/selectionModel.js";
import { Exchange } from "../models/exchangeModel.js";
import { toPublic } from "../db/plugins.js";
import { badRequest } from "../utils/AppError.js";

/** @param {string} email @returns {Promise<{email: string, exchanges: object[]}>} */
export async function getSelection(email) {
    const selection = await Selection.findOne({ email }).populate("exchanges").lean();
    return { email, exchanges: (selection?.exchanges ?? []).filter((item) => item?.email === email).map(toPublic) };
}

/**
 * Sustituye la selección del usuario.
 * @param {string} email
 * @param {string[]} exchangeIds
 * @returns {Promise<{email: string, exchanges: object[]}>}
 * @throws 400 si algún intercambio no existe.
 */
export async function setSelection(email, exchangeIds) {
    const ids = [...new Set(exchangeIds)];
    const found = await Exchange.find({ _id: { $in: ids }, email }).public();
    const byId = new Map(found.map((item) => [item.id, item]));
    const missing = ids.filter((id) => !byId.has(id));
    if (missing.length) throw badRequest(`No existen los intercambios: ${missing.join(", ")}.`);

    await Selection.findOneAndUpdate({ email }, { exchanges: ids }, { upsert: true });
    return { email, exchanges: ids.map((id) => byId.get(id)) };
}
