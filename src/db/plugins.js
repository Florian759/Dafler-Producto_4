/**
 * Objeto de la base de datos a objeto de la API: _id pasa a id, sin __v ni password, fechas en ISO.
 * @param {object | null} doc Documento plano (lean o ret de toJSON).
 * @returns {object | null}
 */
export function toPublic(doc) {
    if (!doc) return doc;
    const { _id, __v, password, ...rest } = doc;
    for (const [key, value] of Object.entries(rest)) {
        if (value instanceof Date) rest[key] = value.toISOString();
    }
    return { id: String(_id), ...rest };
}

/**
 * Plugin: toJSON público y query helper .public() = lean() + toPublic (consultas rápidas de solo lectura).
 * @param {import("mongoose").Schema} schema
 */
export function publicJson(schema) {
    schema.set("toJSON", { transform: (doc, ret) => toPublic(ret) });
    schema.query.public = function () {
        return this.lean().transform((res) => (Array.isArray(res) ? res.map(toPublic) : toPublic(res)));
    };
}
