import * as users from "../controllers/userController.js";
import { requireAdmin, requireAccount, ownerEmail } from "./permissions.js";
import { forbidden } from "../utils/AppError.js";

export const resolvers = {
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
