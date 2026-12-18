import mongoose from "mongoose";
import { publicJson } from "../db/plugins.js";
import { langs, levels, types, services } from "../data/sampleData.js";

const { Schema, model } = mongoose;

const oneOf = (values, label) => ({ values, message: `${label} no válido: {VALUE}` });

const exchangeSchema = new Schema({
    service: { type: String, required: [true, "El tipo es obligatorio"], enum: oneOf(services, "Tipo") },
    lang: { type: String, required: [true, "El idioma es obligatorio"], enum: oneOf(langs, "Idioma") },
    level: { type: String, required: [true, "El nivel es obligatorio"], enum: oneOf(levels, "Nivel") },
    type: { type: String, required: [true, "La modalidad es obligatoria"], enum: oneOf(types, "Modalidad") },
    title: { type: String, required: [true, "El título es obligatorio"], trim: true, minlength: 3, maxlength: 120 },
    description: { type: String, required: [true, "La descripción es obligatoria"], trim: true, minlength: 3, maxlength: 1000 },
    // Mongoose convierte (casting) el texto "2026-10-18" del formulario en Date.
    date: { type: Date, required: true, default: Date.now },
    user: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true }
}, { timestamps: true });

exchangeSchema.plugin(publicJson);
exchangeSchema.index({ service: 1, lang: 1 });
exchangeSchema.index({ email: 1, createdAt: -1 });

/** Hook: un intercambio borrado desaparece de todas las selecciones del dashboard. */
exchangeSchema.post("findOneAndDelete", async function (doc) {
    if (doc) await model("Selection").updateMany({}, { $pull: { exchanges: doc._id } });
});

/**
 * Agregación: número de ofertas y peticiones por idioma (gráfico Canvas).
 * @returns {Promise<{lang: string, offers: number, petitions: number}[]>}
 */
exchangeSchema.statics.statsByLang = function (filter = {}) {
    return this.aggregate([
        { $match: filter },
        { $group: {
            _id: "$lang",
            offers: { $sum: { $cond: [{ $eq: ["$service", "Oferta"] }, 1, 0] } },
            petitions: { $sum: { $cond: [{ $eq: ["$service", "Petición"] }, 1, 0] } }
        } },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, lang: "$_id", offers: 1, petitions: 1 } }
    ]);
};

export const Exchange = model("Exchange", exchangeSchema);
