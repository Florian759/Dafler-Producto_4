import { MongoMemoryServer } from "mongodb-memory-server";
import { once } from "node:events";
import { initDatabase } from "../../src/db/init.js";
import { closeDB } from "../../src/db/connection.js";
import { createServer } from "../../src/server.js";
import config from "../../src/config/index.js";

/** Cada fichero de pruebas usa su propio proceso de MongoDB. */
export async function start(t) {
    config.mongo = { dbName: "daflerTest" };
    config.jwt.expiresIn = "1h";
    const mongo = await MongoMemoryServer.create();
    const server = createServer();
    t.after(async () => {
        await server.sockets.close();
        await closeDB();
        await mongo.stop();
    });
    await initDatabase(mongo.getUri());
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const url = "http://127.0.0.1:" + server.address().port;

    function request(path, token, body) {
        const headers = { "Content-Type": "application/json" };
        if (token) headers.Authorization = "Bearer " + token;
        return fetch(url + path, { method: body ? "POST" : "GET", headers, body: JSON.stringify(body) });
    }

    async function login(name) {
        const response = await request("/api/auth/login", null, { email: name + "@dafler.com", password: "1234" });
        return response.json();
    }

    async function gql(token, query, variables) {
        return (await request("/graphql", token, { query, variables })).json();
    }

    return { url, request, login, gql };
}
