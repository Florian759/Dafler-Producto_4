import * as users from "../controllers/userController.js";
import * as exchanges from "../controllers/exchangeController.js";
import * as selections from "../controllers/selectionController.js";
import { requireAdmin, requireAccount, ownerEmail } from "./permissions.js";
import { forbidden } from "../utils/AppError.js";

async function accessibleExchange(id, session) {
    const item = await exchanges.getExchangeById(id);
    ownerEmail(session, item.email);
    return item;
}

export const resolvers = {
    exchanges({ filter }) {
        return exchanges.getExchanges(filter);
    },

    exchange: ({ id }) => exchanges.getExchangeById(id),

    stats({ email }) {
        return exchanges.getStats(email ? { email: email.trim().toLowerCase() } : {});
    },

    selection({ email }, { session }) {
        return selections.getSelection(ownerEmail(session, email));
    },

    async setSelection({ email, exchangeIds }, { session, sockets }) {
        const owner = ownerEmail(session, email);
        await users.getUserByEmail(owner);
        const result = await selections.setSelection(owner, exchangeIds);
        sockets.notify(owner, "selection:changed");
        return result;
    },

    async createExchange({ input }, { session, sockets }) {
        const owner = await users.getUserByEmail(ownerEmail(session, input.email));
        const item = await exchanges.createExchange(input, owner);
        sockets.notifyAll("exchanges:changed");
        return item;
    },

    async updateExchange({ id, input }, { session, sockets }) {
        await accessibleExchange(id, session);
        const item = await exchanges.updateExchange(id, input);
        sockets.notifyAll("exchanges:changed");
        return item;
    },

    async removeExchange({ id }, { session, sockets }) {
        await accessibleExchange(id, session);
        await exchanges.removeExchange(id);
        sockets.notifyAll("exchanges:changed");
        return true;
    },

    me: (_, { session }) => users.getUserById(session.user),

    users(_, { session }) {
        requireAdmin(session);
        return users.getUsers();
    },

    user({ id }, { session }) {
        requireAccount(session, id);
        return users.getUserById(id);
    },

    userByEmail({ email }, { session }) {
        return users.getUserByEmail(ownerEmail(session, email));
    },

    createUser({ input }, { session }) {
        requireAdmin(session);
        return users.createUser(input);
    },

    async updateUser({ id, input }, { session, sockets }) {
        requireAccount(session, id);
        if (input.role != null) {
            requireAdmin(session);
            if (id === String(session.user)) throw forbidden("No puedes cambiar tu propio rol.");
        }
        const user = await users.updateUser(id, input);
        if (input.role != null) sockets.disconnectAccount(user.id);
        return user;
    },

    async removeUser({ id }, { session, sockets }) {
        requireAdmin(session);
        if (id === String(session.user)) throw forbidden("No puedes borrar tu propia cuenta de administrador.");
        const { user } = await users.removeUser(id);
        sockets.disconnectAccount(user.id);
        sockets.notifyAll("exchanges:changed");
        return true;
    }
};
