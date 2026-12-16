import express from "express";
import { graphql } from "./graphql/handler.js";
import { authenticate, login, logout } from "./controllers/authController.js";
import { AppError, fromMongoose, notFound } from "./utils/AppError.js";

export function createApp() {
    const app = express();
    app.disable("x-powered-by");
    app.use(express.static("public"));
    app.use(express.json({ limit: "64kb" }));
    app.get("/api/health", (req, res) => res.json({ ok: true }));

    app.use((req, res, next) => {
        res.set("Cache-Control", "no-store");
        next();
    });
    app.post("/api/auth/login", async (req, res) => res.json(await login(req.body)));
    app.get("/api/auth/session", authenticate, (req, res) => {
        const { user, name, email, role, expiresAt } = req.session;
        res.json({ user: { id: user, name, email, role }, expiresAt });
    });
    app.post("/api/auth/logout", authenticate, logout);
    app.post("/graphql", authenticate, graphql);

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
