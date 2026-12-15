import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { publicJson } from "../db/plugins.js";
import { langs, roles } from "../data/sampleData.js";

const { Schema, model } = mongoose;

const userSchema = new Schema({
    name: { type: String, required: [true, "El nombre es obligatorio"], trim: true, minlength: [2, "El nombre debe tener al menos 2 caracteres"] },
    email: {
        type: String,
        required: [true, "El email es obligatorio"],
        trim: true,
        lowercase: true,
        unique: true,
        match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "El email no tiene un formato válido"]
    },
    // select: false -> nunca sale en las consultas salvo que se pida con .select("+password")
    password: { type: String, required: [true, "La contraseña es obligatoria"], minlength: [4, "La contraseña debe tener al menos 4 caracteres"], select: false },
    nativeLang: { type: String, required: [true, "El idioma nativo es obligatorio"], enum: { values: langs, message: "Idioma no válido: {VALUE}" } },
    city: { type: String, trim: true },
    role: { type: String, enum: { values: roles, message: "Rol no válido: {VALUE}" }, default: "user", index: true }
}, { timestamps: true });

userSchema.plugin(publicJson);

/** Hook: cifra la contraseña antes de guardar (la validación de minlength ya se ha hecho sobre el texto plano). */
userSchema.pre("save", async function () {
    if (this.isModified("password")) this.password = await bcrypt.hash(this.password, 10);
});

/** Hook: borrado en cascada. Deja en $locals los intercambios borrados para avisar por WebSocket. */
userSchema.post("findOneAndDelete", async function (doc) {
    if (!doc) return;
    const Exchange = model("Exchange");
    const ids = await Exchange.find({ email: doc.email }).distinct("_id");
    await Promise.all([
        Exchange.deleteMany({ _id: { $in: ids } }),
        model("Selection").updateMany({}, { $pull: { exchanges: { $in: ids } } }),
        model("Selection").deleteOne({ email: doc.email }),
        model("Session").deleteMany({ user: doc._id })
    ]);
    doc.$locals.removedExchanges = ids.map(String);
});

/**
 * Compara una contraseña en claro con el hash guardado.
 * @param {string} plain
 * @returns {Promise<boolean>}
 */
userSchema.methods.checkPassword = function (plain) {
    return bcrypt.compare(plain, this.password);
};

export const User = model("User", userSchema);
