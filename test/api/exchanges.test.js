import test from "node:test";
import assert from "node:assert/strict";
import { start } from "../helpers/server.js";

test("Intercambios, estadísticas y selección respetan el propietario", async (t) => {
    const { login, gql } = await start(t);
    const { token } = await login("daniel");
    const admin = await login("dafler");
    const erik = await login("erik");
    const query = "{ exchanges { id email } stats { offers petitions } }";
    const own = (await gql(token, query)).data;
    assert.ok(own.exchanges.every((item) => item.email === "daniel@dafler.com"));
    assert.equal(own.stats.reduce((n, row) => n + row.offers + row.petitions, 0), own.exchanges.length);
    assert.ok((await gql(admin.token, query)).data.exchanges.length > own.exchanges.length);

    const create = "mutation($input:ExchangeInput!) { createExchange(input:$input) { id email user } }";
    const input = {
        service: "Oferta", lang: "Italiano", type: "Presencial",
        level: "A2", title: "Conversación", description: "Los lunes"
    };
    const { id, email } = (await gql(token, create, { input })).data.createExchange;
    assert.equal(email, "daniel@dafler.com");
    const update = `mutation { updateExchange(id:"${id}", input:{title:"Los martes"}) { title } }`;
    const remove = `mutation { removeExchange(id:"${id}") }`;
    const select = `mutation { setSelection(exchangeIds:["${id}","${id}"]) { exchanges { id } } }`;
    for (const operation of [
        update, remove, `{ exchange(id:"${id}") { title } }`,
        `{ selection(email:"${email}") { email } }`, `{ exchanges(filter:{email:"${email}"}) { id } }`
    ]) {
        assert.equal((await gql(erik.token, operation)).errors[0].extensions.code, "FORBIDDEN");
    }
    assert.equal((await gql(erik.token, create, { input: { ...input, email } })).errors[0].extensions.code, "FORBIDDEN");
    assert.equal((await gql(erik.token, select)).errors[0].extensions.code, "BAD_REQUEST");
    assert.equal((await gql(token, select)).data.setSelection.exchanges.length, 1);
    assert.equal((await gql(token, update)).data.updateExchange.title, "Los martes");
    assert.equal((await gql(admin.token, remove)).data.removeExchange, true);
    assert.deepEqual((await gql(token, "{ selection { exchanges { id } } }")).data.selection.exchanges, []);
});
