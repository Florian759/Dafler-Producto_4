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
    exchanges({ filter }, { session }) {
        if (session.role === "admin") return exchanges.getExchanges(filter);
        return exchanges.getExchanges({ ...filter, email: ownerEmail(session, filter?.email) });
    },

    exchange: ({ id }, { session }) => accessibleExchange(id, session),

    stats(_, { session }) {
        return exchanges.getStats(session.role === "admin" ? {} : { email: session.email });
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
        sockets.notify(owner.email, "exchanges:changed");
        return item;
    },

    async updateExchange({ id, input }, { session, sockets }) {
        await accessibleExchange(id, session);
        const item = await exchanges.updateExchange(id, input);
        sockets.notify(item.email, "exchanges:changed");
        return item;
    },

    async removeExchange({ id }, { session, sockets }) {
        const item = await accessibleExchange(id, session);
        await exchanges.removeExchange(id);
        sockets.notify(item.email, "exchanges:changed");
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
        sockets.notify(user.email, "exchanges:changed");
        return true;
    }
};
