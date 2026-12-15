/** Error controlado de la aplicación: lleva el código HTTP y un código legible. */
export class AppError extends Error {
    /**
     * @param {string} message Mensaje para el cliente.
     * @param {number} [status=500] Código HTTP.
     * @param {string} [code="INTERNAL_SERVER_ERROR"] Código legible.
     */
    constructor(message, status = 500, code = "INTERNAL_SERVER_ERROR") {
        super(message);
        this.name = "AppError";
        this.status = status;
        this.code = code;
    }
}

export const badRequest = (message) => new AppError(message, 400, "BAD_REQUEST");
export const unauthorized = (message) => new AppError(message, 401, "UNAUTHENTICATED");
export const forbidden = (message) => new AppError(message, 403, "FORBIDDEN");
export const notFound = (message) => new AppError(message, 404, "NOT_FOUND");
export const conflict = (message) => new AppError(message, 409, "CONFLICT");

/**
 * Convierte los errores de Mongoose/MongoDB en AppError; deja pasar el resto.
 * @param {Error} err
 * @returns {Error}
 */
export function fromMongoose(err) {
    if (err instanceof AppError) return err;
    if (err.name === "ValidationError") {
        return badRequest(`Datos no válidos: ${Object.values(err.errors).map((e) => e.message).join("; ")}.`);
    }
    if (err.name === "CastError") return badRequest(`Valor no válido para ${err.path}.`);
    if (err.code === 11000) return conflict(`Ya existe un registro con ese ${Object.keys(err.keyValue ?? {}).join(", ") || "valor"}.`);
    return err;
}
