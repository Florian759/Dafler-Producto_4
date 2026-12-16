import http from "node:http";
import https from "node:https";
import { readFileSync } from "node:fs";
import { createApp } from "./app.js";

/** En local se pueden indicar los dos ficheros PEM. En CodeSandbox el proxy termina TLS. */
export function createServer({ key, cert } = {}) {
    const app = createApp();
    if (!key && !cert) return http.createServer(app);
    if (!key || !cert) throw new Error("Indica HTTPS_KEY y HTTPS_CERT juntos.");
    return https.createServer({ key: readFileSync(key), cert: readFileSync(cert) }, app);
}
