import mongoose from "mongoose";
import { publicJson } from "../db/plugins.js";

const { Schema, model } = mongoose;

const selectionSchema = new Schema({
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    exchanges: [{ type: Schema.Types.ObjectId, ref: "Exchange" }]
}, { timestamps: true });

selectionSchema.plugin(publicJson);

export const Selection = model("Selection", selectionSchema);
