import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { io } from "socket.io-client";
import { start } from "../helpers/server.js";

test("Los cambios de intercambios llegan a todos los conectados y la selección solo al propietario y administración", { timeout: 15000 }, async (t) => {
    const { url, login, gql, request } = await start(t);

    function connect(token) {
        const socket = io(url, { auth: { token }, transports: ["websocket"], reconnection: false });
        t.after(() => socket.close());
        return socket;
    }

    const [error] = await once(connect("incorrecto"), "connect_error");
    assert.equal(error.message, "UNAUTHENTICATED");
    const { token } = await login("daniel");
    const accounts = [token, (await login("dafler")).token, (await login("erik")).token];
    const [owner, admin, other] = await Promise.all(accounts.map(async (value) => {
        const socket = connect(value);
        await once(socket, "connect");
        return socket;
    }));

    const published = Promise.all([
        once(owner, "exchanges:changed"),
        once(admin, "exchanges:changed"),
        once(other, "exchanges:changed")
    ]);
    const result = await gql(token, `mutation {
        createExchange(input:{service:"Oferta",lang:"Inglés",type:"Presencial",
            level:"B1",title:"Inglés",description:"Lunes"}) { id }
    }`);
    assert.ok(result.data.createExchange.id);
    await published;

    const otherSelectionEvents = [];
    other.on("selection:changed", () => otherSelectionEvents.push("selection:changed"));
    const selected = Promise.all([
        once(owner, "selection:changed"),
        once(admin, "selection:changed")
    ]);
    await gql(token, "mutation { setSelection(exchangeIds:[]) { email } }");
    await selected;

    const disconnected = once(owner, "disconnect");
    await request("/api/auth/logout", token, {});
    await disconnected;

    assert.deepEqual(otherSelectionEvents, []);
    assert.ok(admin.connected && other.connected);
    assert.equal((await once(connect(token), "connect_error"))[0].message, "UNAUTHENTICATED");
});
