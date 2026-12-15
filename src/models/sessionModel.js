import mongoose from "mongoose";

const { Schema, model } = mongoose;

const sessionSchema = new Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    email: { type: String, required: true },
    name: { type: String, required: true },
    role: { type: String, required: true },
    expiresAt: { type: Date, required: true }
}, { timestamps: true });

// TTL: MongoDB borra el documento en cuanto pasa expiresAt.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session = model("Session", sessionSchema);
