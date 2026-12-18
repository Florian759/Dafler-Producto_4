import http from "node:http";
import https from "node:https";
import { readFileSync } from "node:fs";
import { createApp } from "./app.js";
import { attachSockets } from "./sockets.js";

/** En local se pueden indicar los dos ficheros PEM. En CodeSandbox el proxy termina TLS. */
export function createServer({ key, cert } = {}) {
    const app = createApp();
    if (Boolean(key) !== Boolean(cert)) throw new Error("Indica HTTPS_KEY y HTTPS_CERT juntos.");
    const server = key
        ? https.createServer({ key: readFileSync(key), cert: readFileSync(cert) }, app)
        : http.createServer(app);
    server.sockets = attachSockets(server);
    app.locals.sockets = server.sockets;
    return server;
}
