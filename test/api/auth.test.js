import test from "node:test";
import assert from "node:assert/strict";
import { start } from "../helpers/server.js";
import { Session } from "../../src/models/sessionModel.js";

test("Inicio, consulta, cierre y caducidad de sesión", async (t) => {
    const { request, login } = await start(t);
    const path = "/api/auth/session";
    assert.equal((await request(path)).status, 401);
    assert.equal((await request("/api/auth/login", null, { email: "daniel@dafler.com", password: "mal" })).status, 401);
    const { token, user } = await login("Daniel");
    assert.equal(user.role, "user");
    assert.ok(!("password" in user));
    assert.equal((await (await request(path, token)).json()).user.id, user.id);
    assert.equal((await request("/api/auth/logout", token, {})).status, 204);
    assert.equal((await request(path, token)).status, 401);
    const second = await login("daniel");
    await Session.updateMany({}, { expiresAt: new Date(0) });
    assert.equal((await request(path, second.token)).status, 401);
});
