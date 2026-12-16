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

    type Query {
        me: User!
        users: [User!]!
        user(id: ID!): User
        userByEmail(email: String!): User
    }

    type Mutation {
        createUser(input: UserInput!): User!
        updateUser(id: ID!, input: UserUpdateInput!): User!
        removeUser(id: ID!): Boolean!
    }
`);
