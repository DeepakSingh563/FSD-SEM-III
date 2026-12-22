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
`);

// Resolvers matching the Query fields in the schema
const root = {
  users: () => users,
  user: ({ id }) => users.find((u) => u.id === id),
};

app.all("/graphql", createHandler({ schema, rootValue: root }));

app.listen(PORT, () => {
  console.log(`GraphQL server running at http://localhost:${PORT}/graphql`);
});
