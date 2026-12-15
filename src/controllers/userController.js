import { User } from "../models/userModel.js";
import { Session } from "../models/sessionModel.js";
import { notFound } from "../utils/AppError.js";

/** Quita los campos sin valor (GraphQL manda null en los opcionales). */
const given = (input) => Object.fromEntries(Object.entries(input).filter(([, v]) => v != null));

/** @returns {Promise<object[]>} Todos los usuarios ordenados por nombre. */
export function getUsers() {
    return User.find().sort({ name: 1 }).public();
}

/** @param {string} id @returns {Promise<object>} @throws 404 si no existe. */
export async function getUserById(id) {
    const user = await User.findById(id).public();
    if (!user) throw notFound(`No existe el usuario ${id}.`);
    return user;
}

/** @param {string} email @returns {Promise<object>} @throws 404 si no existe. */
export async function getUserByEmail(email) {
    const user = await User.findOne({ email: email.trim().toLowerCase() }).public();
    if (!user) throw notFound(`No existe el usuario ${email}.`);
    return user;
}

/** @param {object} input Datos del usuario. @returns {Promise<object>} Usuario creado (sin contraseña). */
export async function createUser(input) {
    return (await User.create(given(input))).toJSON();
}

/** @param {string} id @param {object} input Campos a cambiar. @returns {Promise<object>} */
export async function updateUser(id, input) {
    const user = await User.findById(id);
    if (!user) throw notFound(`No existe el usuario ${id}.`);
    Object.assign(user, given(input));
    await user.save();
    if (input.role || input.name) await Session.updateMany({ user: user._id }, { role: user.role, name: user.name });
    return user.toJSON();
}

/**
 * Borra el usuario; el hook del modelo borra en cascada sus intercambios, selección y sesiones.
 * @param {string} id
 * @returns {Promise<{ user: object, removedExchanges: string[] }>}
 */
export async function removeUser(id) {
    const user = await User.findByIdAndDelete(id);
    if (!user) throw notFound(`No existe el usuario ${id}.`);
    return { user: user.toJSON(), removedExchanges: user.$locals.removedExchanges ?? [] };
}
