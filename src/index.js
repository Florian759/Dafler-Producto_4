import { once } from "node:events";
import config from "./config/index.js";
import { initDatabase } from "./db/init.js";
import { closeDB } from "./db/connection.js";
import { createServer } from "./server.js";

try {
    const server = createServer(config.https);
    await initDatabase();
    server.listen(config.port, config.host);
    await once(server, "listening");
    const protocol = config.https.cert ? "https" : "http";
    console.log(`Dafler en ${protocol}://${config.host}:${server.address().port}`);

    function shutdown() {
        server.sockets.close().then(closeDB);
    }
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
} catch (error) {
    console.error("No se pudo iniciar Dafler.", error.name, error.code ?? "");
    await closeDB();
    process.exitCode = 1;
}
