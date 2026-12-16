import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { io } from "socket.io-client";
import { start } from "../helpers/server.js";

test("Solo el propietario y administración reciben los avisos del dashboard", { timeout: 15000 }, async (t) => {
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
    const events = [];
    other.onAny((event) => events.push(event));
    const received = (event) => Promise.all([once(owner, event), once(admin, event)]);
    const published = received("exchanges:changed");
    const result = await gql(token, `mutation {
        createExchange(input:{service:"Oferta",lang:"Inglés",type:"Presencial",
            level:"B1",title:"Inglés",description:"Lunes"}) { id }
    }`);
    assert.ok(result.data.createExchange.id);
    await published;
    const selected = received("selection:changed");
    await gql(token, "mutation { setSelection(exchangeIds:[]) { email } }");
    await selected;
    const disconnected = once(owner, "disconnect");
    await request("/api/auth/logout", token, {});
    await disconnected;
    assert.deepEqual(events, []);
    assert.ok(admin.connected && other.connected);
    assert.equal((await once(connect(token), "connect_error"))[0].message, "UNAUTHENTICATED");
});
