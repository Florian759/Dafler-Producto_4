import test from "node:test";
import assert from "node:assert/strict";
import { start } from "../helpers/server.js";

test("El perfil es privado y solo administración gestiona cuentas y roles", async (t) => {
    const { login, gql, request } = await start(t);
    const { token, user } = await login("daniel");
    const admin = await login("dafler");
    assert.equal((await request("/graphql", null, { query: "{ me { id } }" })).status, 401);
    assert.equal((await gql(token, "{ me { id } }")).data.me.id, user.id);
    for (const query of [
        "{ users { email } }",
        '{ userByEmail(email:"erik@dafler.com") { id } }',
        `mutation { updateUser(id:"${user.id}",input:{role:admin}) { role } }`,
        `mutation { removeUser(id:"${admin.user.id}") }`
    ]) {
        assert.equal((await gql(token, query)).errors[0].extensions.code, "FORBIDDEN");
    }
    const edit = `mutation { updateUser(id:"${user.id}",input:{city:"Vic"}) { city } }`;
    assert.equal((await gql(token, edit)).data.updateUser.city, "Vic");
    const create = 'mutation { createUser(input:{name:"Ana",email:"ana@example.org",nativeLang:"Catalán",password:"prueba"}) { id role } }';
    const { id, role } = (await gql(admin.token, create)).data.createUser;
    assert.equal(role, "user");
    assert.equal((await gql(admin.token, create)).errors[0].extensions.code, "CONFLICT");
    assert.equal((await gql(admin.token, `mutation { removeUser(id:"${id}") }`)).data.removeUser, true);
    assert.equal((await gql(admin.token, `{ user(id:"${id}") { name } }`)).errors[0].extensions.code, "NOT_FOUND");
});
