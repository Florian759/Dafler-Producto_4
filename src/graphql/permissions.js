import { forbidden } from "../utils/AppError.js";

export function requireAdmin(session) {
    if (session.role !== "admin") throw forbidden("Se requiere el rol de administrador.");
}

/** Los intercambios y las selecciones se relacionan con el usuario por email. */
export function ownerEmail(session, email) {
    const owner = email?.trim().toLowerCase() ?? session.email;
    if (owner !== session.email) requireAdmin(session);
    return owner;
}

export function requireAccount(session, id) {
    if (id !== String(session.user)) requireAdmin(session);
}
