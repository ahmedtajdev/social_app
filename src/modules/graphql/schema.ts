import { GraphQLObjectType, GraphQLSchema } from "graphql";
import { userGQLSchema } from "../user";
import { postGQLSchema } from "../post";

const query = new GraphQLObjectType({
  name: "Root_Schema_Query",
  description: "Root object type for query operations",
  fields: {
    ...userGQLSchema.registerQuery(),
    ...postGQLSchema.registerQuery(),
  },
});

const mutation = new GraphQLObjectType({
  name: "Root_Schema_Mutation",
  description: "Root object type for mutation operations",
  fields: {
    ...userGQLSchema.registerMutation(),
    ...postGQLSchema.registerMutation(),
  },
});

export const schema = new GraphQLSchema({ query, mutation });
