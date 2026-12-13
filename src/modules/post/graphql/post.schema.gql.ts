import * as postTypes from "./post.types.gql";
import * as postArgs from "./post.args.gql";
import postResolver from "./post.resolver";

export class PostGQLSchema {
  constructor() {}

  registerQuery() {
    return {
      getPost: {
        type: postTypes.postType,
        args: postArgs.getPost,
        resolve: postResolver.getPost,
      },
    };
  }

  registerMutation() {
    return {
      reactOnPost: {
        type: postTypes.reactOnPostType,
        args: postArgs.reactOnPost,
        resolve: postResolver.reactOnPost,
      },
    };
  }
}

export default new PostGQLSchema();
