import { createHandler } from "graphql-http/lib/use/express";
import { GraphQLError } from "graphql";
import { schema } from "./schema.js";
import { resolvers } from "./resolvers.js";
import { AppError, fromMongoose } from "../utils/AppError.js";

export const graphql = createHandler({
    schema,
    rootValue: resolvers,
    context: ({ raw }) => ({ session: raw.session, sockets: raw.app.locals.sockets }),
    formatError(error) {
        if (!error.path) return error;
        const cause = fromMongoose(error.originalError ?? error);
        const safe = cause instanceof AppError ? cause : new AppError("Error interno del servidor.");
        return new GraphQLError(safe.message, {
            path: error.path, extensions: { code: safe.code, status: safe.status }
        });
    }
});
