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

    async setSelection({ email, exchangeIds }, { session }) {
        const owner = ownerEmail(session, email);
        await users.getUserByEmail(owner);
        return selections.setSelection(owner, exchangeIds);
    },

    async createExchange({ input }, { session }) {
        const owner = await users.getUserByEmail(ownerEmail(session, input.email));
        return exchanges.createExchange(input, owner);
    },

    async updateExchange({ id, input }, { session }) {
        await accessibleExchange(id, session);
        return exchanges.updateExchange(id, input);
    },

    async removeExchange({ id }, { session }) {
        await accessibleExchange(id, session);
        return exchanges.removeExchange(id);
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

    updateUser({ id, input }, { session }) {
        requireAccount(session, id);
        if (input.role != null) {
            requireAdmin(session);
            if (id === String(session.user)) throw forbidden("No puedes cambiar tu propio rol.");
        }
        return users.updateUser(id, input);
    },

    async removeUser({ id }, { session }) {
        requireAdmin(session);
        if (id === String(session.user)) throw forbidden("No puedes borrar tu propia cuenta de administrador.");
        await users.removeUser(id);
        return true;
    }
};
