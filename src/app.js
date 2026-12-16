import express from "express";
import { AppError, fromMongoose, notFound } from "./utils/AppError.js";

export function createApp() {
    const app = express();
    app.disable("x-powered-by");
    app.use(express.static("public"));
    app.use(express.json({ limit: "64kb" }));
    app.get("/api/health", (req, res) => res.json({ ok: true }));

    app.use((req, res, next) => next(notFound("Ruta desconocida.")));
    app.use((err, req, res, next) => {
        if (res.headersSent) return next(err);
        const error = fromMongoose(err);
        if (error instanceof AppError) {
            return res.status(error.status).json({ code: error.code, message: error.message });
        }
        if (err.status === 400 || err.status === 413) {
            return res.status(err.status).json({ message: "Comprueba el formato y el tamaño del JSON." });
        }
        console.error(err.name);
        res.status(500).json({ message: "Error interno del servidor." });
    });
    return app;
}
