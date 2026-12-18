import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { get } from "node:https";
import { createInterface } from "node:readline";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createServer } from "../../src/server.js";

test("HTTPS exige certificado y clave juntos", () => {
    assert.throws(() => createServer({ cert: "cert.pem" }), /HTTPS_KEY/);
});

test("Arranque de Dafler con MongoDB temporal y certificado local", { timeout: 30000 }, async (t) => {
    try {
        execFileSync("openssl", ["version"]);
    } catch (error) {
        if (error.code === "ENOENT") return t.skip("Se necesita OpenSSL para generar el certificado.");
        throw error;
    }
    const dir = mkdtempSync(join(tmpdir(), "dafler-"));
    const key = join(dir, "key.pem");
    const cert = join(dir, "cert.pem");
    const config = join(dir, "openssl.cnf");
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    writeFileSync(config, "[req]\ndistinguished_name=dn\nprompt=no\n[dn]\nCN=localhost\n");
    execFileSync("openssl", [
        "req", "-config", config, "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
        "-addext", "subjectAltName=IP:127.0.0.1", "-keyout", key, "-out", cert
    ], { stdio: "pipe" });

    const mongo = await MongoMemoryServer.create();
    const child = spawn(process.execPath, ["src/index.js"], {
        windowsHide: true,
        env: {
            ...process.env, HTTPS_KEY: key, HTTPS_CERT: cert, HOST: "127.0.0.1", PORT: "0",
            MONGO_URI: mongo.getUri(), MONGO_DB_NAME: "daflerTest", MONGODB_USERNAME: "", MONGODB_PASSWORD: ""
        }
    });
    t.after(async () => {
        if (child.exitCode === null && !child.signalCode) {
            const closed = once(child, "close");
            child.kill();
            await closed;
        }
        await mongo.stop();
    });
    const lines = createInterface({ input: child.stdout });
    for await (const line of lines) {
        if (!line.startsWith("Dafler en https://")) continue;
        const url = line.slice("Dafler en ".length);
        const [response] = await once(get(url + "/api/health", { ca: readFileSync(cert) }), "response");
        assert.equal(response.statusCode, 200);
        let body = "";
        for await (const chunk of response) body += chunk;
        assert.deepEqual(JSON.parse(body), { ok: true });
        return;
    }
    assert.fail("El servidor terminó antes de escuchar por HTTPS.");
});
