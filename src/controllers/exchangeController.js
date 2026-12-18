import { Exchange } from "../models/exchangeModel.js";
import { notFound } from "../utils/AppError.js";

const given = (input) => Object.fromEntries(Object.entries(input ?? {}).filter(([, v]) => v != null && v !== ""));

/**
 * @param {object} [filter] Filtros opcionales: service, lang, level, type, email.
 * @returns {Promise<object[]>} Intercambios, los más recientes primero.
 */
export function getExchanges(filter) {
    return Exchange.find(given(filter)).sort({ date: -1, _id: -1 }).public();
}

/** @param {string} id @returns {Promise<object>} @throws 404 si no existe. */
export async function getExchangeById(id) {
    const item = await Exchange.findById(id).public();
    if (!item) throw notFound(`No existe el intercambio ${id}.`);
    return item;
}

/**
 * @param {object} input Datos del intercambio.
 * @param {{ name: string, email: string }} owner Autor (el usuario de la sesión o el elegido por un admin).
 * @returns {Promise<object>} Intercambio creado.
 */
export async function createExchange(input, owner) {
    const { email, ...data } = given(input);
    return (await Exchange.create({ ...data, user: owner.name, email: owner.email })).toJSON();
}

/** @param {string} id @param {object} input Campos a cambiar. @returns {Promise<object>} */
export async function updateExchange(id, input) {
    const item = await Exchange.findById(id);
    if (!item) throw notFound(`No existe el intercambio ${id}.`);
    Object.assign(item, given(input));
    await item.save();
    return item.toJSON();
}

/** @param {string} id @returns {Promise<boolean>} @throws 404 si no existe. */
export async function removeExchange(id) {
    if (!(await Exchange.findByIdAndDelete(id))) throw notFound(`No existe el intercambio ${id}.`);
    return true;
}

/** @returns {Promise<{lang: string, offers: number, petitions: number}[]>} */
export function getStats(filter) {
    return Exchange.statsByLang(filter);
}
