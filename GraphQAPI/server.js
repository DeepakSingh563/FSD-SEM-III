import express from "express";
import { buildSchema } from "graphql";
import { createHandler } from "graphql-http/lib/use/express";

const app = express();
const PORT = 4000;

const users = [
    { id: "1", name: "deepak", role: "developer" },
    { id: "2", name: "jay", role: "developer" },
];

const schema = buildSchema(`
  type User {
    id: ID!
    name: String!
    role: String
  }

  type Query {
    users: [User]
    user(id: ID!): User
  }
    type Mutation{
        addUser(name:String!,role:String!):User
    }
`);


const root = {
    users: () => users,
    user: ({ id }) => users.find((u) => u.id === id),
    addUser: ({ name, role }) => {
        const id = String(users.length + 1);
        const user = { id, name, role };
        users.push(user);
        return user;
    }
};

app.all("/graphql", createHandler({ schema, rootValue: root }));

app.listen(PORT, () => {
    console.log(`GraphQL server running at http://localhost:${PORT}/graphql`);
});
