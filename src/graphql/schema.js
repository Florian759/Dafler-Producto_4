import { buildSchema } from "graphql";

export const schema = buildSchema(`
    enum Role { admin user }

    type User {
        id: ID!
        name: String!
        email: String!
        role: Role!
        nativeLang: String!
        city: String
    }

    input UserInput {
        name: String!
        email: String!
        password: String!
        nativeLang: String!
        city: String
        role: Role
    }

    input UserUpdateInput {
        name: String
        password: String
        nativeLang: String
        city: String
        role: Role
    }

    type Exchange {
        id: ID!
        service: String!
        lang: String!
        level: String!
        type: String!
        user: String!
        email: String!
        title: String!
        description: String!
        date: String!
    }

    type Selection {
        email: String!
        exchanges: [Exchange!]!
    }

    type LangStats {
        lang: String!
        offers: Int!
        petitions: Int!
    }

    input ExchangeFilter {
        service: String
        lang: String
        level: String
        type: String
        user: String
        email: String
    }

    input ExchangeInput {
        service: String!
        lang: String!
        level: String!
        type: String!
        title: String!
        description: String!
        date: String
        email: String
    }

    input ExchangeUpdateInput {
        service: String
        lang: String
        level: String
        type: String
        title: String
        description: String
        date: String
    }

    type Query {
        exchanges(filter: ExchangeFilter): [Exchange!]!
        exchange(id: ID!): Exchange
        selection(email: String): Selection!
        stats(email: String): [LangStats!]!
        me: User!
        users: [User!]!
        user(id: ID!): User
        userByEmail(email: String!): User
    }

    type Mutation {
        createExchange(input: ExchangeInput!): Exchange!
        updateExchange(id: ID!, input: ExchangeUpdateInput!): Exchange!
        removeExchange(id: ID!): Boolean!
        setSelection(exchangeIds: [ID!]!, email: String): Selection!
        createUser(input: UserInput!): User!
        updateUser(id: ID!, input: UserUpdateInput!): User!
        removeUser(id: ID!): Boolean!
    }
`);
