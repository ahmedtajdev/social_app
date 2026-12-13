import { GraphQLID, GraphQLNonNull } from "graphql";
import { GQLReactionEnum } from "./post.types.gql";

export const getPost = {
  postId: { type: new GraphQLNonNull(GraphQLID) },
};

export const reactOnPost = {
  postId: { type: new GraphQLNonNull(GraphQLID) },
  reaction: { type: new GraphQLNonNull(GQLReactionEnum) },
};
