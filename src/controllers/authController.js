import jwt from "jsonwebtoken";
import config from "../config/index.js";
import { User } from "../models/userModel.js";
import { Session } from "../models/sessionModel.js";
import { unauthorized } from "../utils/AppError.js";

/** @param {object} input Credenciales recibidas desde el formulario. */
export async function login({ email, password } = {}) {
    const invalid = unauthorized("Correo o contraseña incorrectos.");
    if (typeof email !== "string" || typeof password !== "string") throw invalid;
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
    if (!user || !(await user.checkPassword(password))) throw invalid;

    const session = new Session({ user: user._id, email: user.email, name: user.name, role: user.role });
    const token = jwt.sign({ sid: session.id }, config.jwt.secret, {
        subject: user.id, expiresIn: config.jwt.expiresIn, algorithm: "HS256"
    });
    session.expiresAt = new Date(jwt.decode(token).exp * 1000);
    await session.save();
    return { token, user: user.toJSON(), expiresAt: session.expiresAt };
}

/** El índice TTL se ejecuta periódicamente. Hay que comprobar la fecha en cada petición. */
export async function getSession(token) {
    const invalid = unauthorized("Inicia sesión de nuevo.");
    let claims;
    try {
        claims = jwt.verify(token, config.jwt.secret, { algorithms: ["HS256"] });
    } catch {
        throw invalid;
    }
    const session = await Session.findOne({
        _id: claims.sid, user: claims.sub, expiresAt: { $gt: new Date() }
    });
    if (!session) throw invalid;
    return session;
}

export async function authenticate(req, res, next) {
    const token = /^Bearer (\S+)$/i.exec(req.get("authorization") ?? "")?.[1];
    req.session = await getSession(token);
    next();
}

export async function logout(req, res) {
    await Session.deleteOne({ _id: req.session._id });
    req.app.locals.sockets.disconnectSession(req.session.id);
    res.sendStatus(204);
}
