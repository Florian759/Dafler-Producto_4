import test from "node:test";
import assert from "node:assert/strict";
import { start } from "../helpers/server.js";

test("El tablón es visible para usuarios autenticados y la edición y selección respetan el propietario", async (t) => {
    const { login, gql } = await start(t);
    const { token } = await login("daniel");
    const admin = await login("dafler");
    const erik = await login("erik");

    const allQuery = "{ exchanges { id email } stats { offers petitions } }";
    const board = (await gql(token, allQuery)).data;
    const adminBoard = (await gql(admin.token, allQuery)).data;
    assert.equal(board.exchanges.length, adminBoard.exchanges.length);
    assert.ok(board.exchanges.some((item) => item.email !== "daniel@dafler.com"));
    assert.equal(board.stats.reduce((n, row) => n + row.offers + row.petitions, 0), board.exchanges.length);

    const own = (await gql(token, '{ exchanges(filter:{email:"daniel@dafler.com"}) { id email } stats(email:"daniel@dafler.com") { offers petitions } }')).data;
    assert.ok(own.exchanges.every((item) => item.email === "daniel@dafler.com"));
    assert.equal(own.stats.reduce((n, row) => n + row.offers + row.petitions, 0), own.exchanges.length);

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
    const selectOtherAccount = `mutation { setSelection(exchangeIds:["${id}"], email:"${email}") { exchanges { id } } }`;

    for (const operation of [
        update, remove, selectOtherAccount,
        `{ selection(email:"${email}") { email } }`
    ]) {
        assert.equal((await gql(erik.token, operation)).errors[0].extensions.code, "FORBIDDEN");
    }
    assert.equal((await gql(erik.token, create, { input: { ...input, email } })).errors[0].extensions.code, "FORBIDDEN");

    // Erik puede añadir el intercambio de Daniel a SU propia selección, y Daniel a la suya.
    assert.equal((await gql(erik.token, select)).data.setSelection.exchanges.length, 1);
    assert.equal((await gql(token, select)).data.setSelection.exchanges.length, 1);
    assert.equal((await gql(token, update)).data.updateExchange.title, "Los martes");
    assert.equal((await gql(admin.token, remove)).data.removeExchange, true);

    // Al borrarse el intercambio, desaparece de todas las selecciones.
    assert.deepEqual((await gql(token, "{ selection { exchanges { id } } }")).data.selection.exchanges, []);
    assert.deepEqual((await gql(erik.token, "{ selection { exchanges { id } } }")).data.selection.exchanges, []);
});
