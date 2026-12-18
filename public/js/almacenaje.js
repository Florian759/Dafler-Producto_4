/**
 * Capa de acceso a datos mediante la API HTML5 Fetch.
 * Sustituye el almacenamiento local (localStorage / IndexedDB) del Producto 2
 * por peticiones HTTP/HTTPS al servidor Express + GraphQL + Mongoose.
 *
 * El JWT se mantiene únicamente en memoria: al recargar la página se vuelve a iniciar sesión.
 */

let token;
let unauthorizedHandler = null;

export function getToken() {
    return token;
}

export function clearToken() {
    token = undefined;
}

export function onUnauthorized(handler) {
    unauthorizedHandler = handler;
}

function notifyUnauthorized(message) {
    token = undefined;
    if (typeof unauthorizedHandler === "function") {
        unauthorizedHandler(message);
    }
}

/**
 * Realiza una petición JSON al servidor adjuntando el token Bearer si existe.
 * Controla errores HTTP y errores GraphQL devueltos con HTTP 200.
 */
export async function api(path, body) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;

    const options = {
        method: body === undefined ? "GET" : "POST",
        headers
    };
    if (body !== undefined) {
        options.body = JSON.stringify(body);
    }

    let response;
    try {
        response = await fetch(path, options);
    } catch {
        throw new Error("No se ha podido conectar con el servidor.");
    }

    if (response.status === 204) return undefined;

    let result = null;
    try {
        result = await response.json();
    } catch {
        result = null;
    }

    const gqlError = result?.errors?.[0];
    const code = gqlError?.extensions?.code ?? result?.code;
    const status = gqlError?.extensions?.status ?? response.status;
    const message = gqlError?.message ?? result?.message ?? "Error de conexión";

    if (response.status === 401 || code === "UNAUTHENTICATED") {
        const hadToken = Boolean(token);
        const isLoginRequest = path === "/api/auth/login";
        if (hadToken && !isLoginRequest) {
            notifyUnauthorized(message);
        } else {
            token = undefined;
        }
        const error = new Error(message);
        error.status = 401;
        error.code = "UNAUTHENTICATED";
        throw error;
    }

    if (!response.ok || result?.errors?.length) {
        const error = new Error(message);
        error.status = status;
        error.code = code;
        throw error;
    }

    return result;
}

/** Ejecuta una consulta o mutación GraphQL y devuelve result.data. */
export async function graphql(query, variables = {}) {
    const result = await api("/graphql", { query, variables });
    return result.data;
}

/* ========================= Autenticación y sesión ========================= */

export async function iniciarSesion(email, password) {
    const result = await api("/api/auth/login", { email, password });
    token = result.token;
    return result.user;
}

export async function comprobarSesion() {
    return api("/api/auth/session");
}

export async function cerrarSesion() {
    try {
        if (token) {
            await api("/api/auth/logout", {});
        }
    } finally {
        token = undefined;
    }
}

/* ========================= Consultas combinadas ========================= */

const EXCHANGE_FIELDS = `
    id
    service
    lang
    level
    type
    user
    email
    title
    description
    date
`;

const USER_FIELDS = `
    id
    name
    email
    role
    nativeLang
    city
`;

export async function getDashboardData(selectionEmail) {
    const variables = selectionEmail ? { email: selectionEmail } : {};
    return graphql(
        `query($email: String) {
            me { ${USER_FIELDS} }
            exchanges { ${EXCHANGE_FIELDS} }
            selection(email: $email) {
                email
                exchanges { id }
            }
            stats { lang offers petitions }
        }`,
        variables
    );
}

/* ========================= Usuarios ========================= */

export async function getMe() {
    const data = await graphql(`{ me { ${USER_FIELDS} } }`);
    return data.me;
}

export async function getUsers() {
    const data = await graphql(`{ users { ${USER_FIELDS} } }`);
    return data.users;
}

export async function getUserById(id) {
    const data = await graphql(
        `query($id: ID!) { user(id: $id) { ${USER_FIELDS} } }`,
        { id }
    );
    return data.user;
}

export async function getUserByEmail(email) {
    const data = await graphql(
        `query($email: String!) { userByEmail(email: $email) { ${USER_FIELDS} } }`,
        { email }
    );
    return data.userByEmail;
}

export async function createUser(input) {
    const data = await graphql(
        `mutation($input: UserInput!) { createUser(input: $input) { ${USER_FIELDS} } }`,
        { input }
    );
    return data.createUser;
}

export const setUser = createUser;

export async function updateUser(id, input) {
    const data = await graphql(
        `mutation($id: ID!, $input: UserUpdateInput!) {
            updateUser(id: $id, input: $input) { ${USER_FIELDS} }
        }`,
        { id, input }
    );
    return data.updateUser;
}

export async function removeUser(id) {
    const data = await graphql(
        `mutation($id: ID!) { removeUser(id: $id) }`,
        { id }
    );
    return data.removeUser;
}

export const removeUserById = removeUser;

/* ========================= Intercambios ========================= */

function cleanFilter(filter) {
    if (!filter) return undefined;
    const cleaned = Object.fromEntries(
        Object.entries(filter).filter(([, value]) => value != null && String(value).trim() !== "")
    );
    return Object.keys(cleaned).length ? cleaned : undefined;
}

export async function obtainExchanges(filter) {
    const cleaned = cleanFilter(filter);
    const data = await graphql(
        `query($filter: ExchangeFilter) {
            exchanges(filter: $filter) { ${EXCHANGE_FIELDS} }
        }`,
        cleaned ? { filter: cleaned } : {}
    );
    return data.exchanges;
}

export async function createExchange(input) {
    const data = await graphql(
        `mutation($input: ExchangeInput!) {
            createExchange(input: $input) { ${EXCHANGE_FIELDS} }
        }`,
        { input }
    );
    return data.createExchange;
}

export async function updateExchange(id, input) {
    const data = await graphql(
        `mutation($id: ID!, $input: ExchangeUpdateInput!) {
            updateExchange(id: $id, input: $input) { ${EXCHANGE_FIELDS} }
        }`,
        { id, input }
    );
    return data.updateExchange;
}

export async function removeExchange(id) {
    const data = await graphql(
        `mutation($id: ID!) { removeExchange(id: $id) }`,
        { id }
    );
    return data.removeExchange;
}

/* ========================= Selección y estadísticas ========================= */

export async function getSelection(email) {
    const variables = email ? { email } : {};
    const data = await graphql(
        `query($email: String) {
            selection(email: $email) {
                email
                exchanges { id }
            }
        }`,
        variables
    );
    return data.selection;
}

export async function saveSelection(ids, email) {
    const variables = email ? { ids, email } : { ids };
    const data = await graphql(
        `mutation($ids: [ID!]!, $email: String) {
            setSelection(exchangeIds: $ids, email: $email) {
                email
                exchanges { id }
            }
        }`,
        variables
    );
    return data.setSelection;
}

export const guardarSeleccion = saveSelection;

export async function getStats(email) {
    const variables = email ? { email } : {};
    const data = await graphql(
        `query($email: String) { stats(email: $email) { lang offers petitions } }`,
        variables
    );
    return data.stats;
}
