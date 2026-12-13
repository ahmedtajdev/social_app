import { ReactionEnum } from "../../../common/enum";
import { IPost } from "../../../common/interface";
import { GQLAuhtentication, GQLValidation } from "../../../middleware";
import postService, { PostService } from "../post.service";
import * as validators from "../post.validation";

export class PostResolver {
  private readonly postService: PostService;
  constructor() {
    this.postService = postService;
  }

  getPost = async (
    parent: unknown,
    args: { postId: string },
    ctx: any,
  ): Promise<IPost> => {
    const { user } = await GQLAuhtentication({
      req: ctx.req,
    });

    const { postId } = await GQLValidation<{ postId: string }>(
      validators.getPost,
      args,
      ctx,
    );

    return await this.postService.getPost({ postId, user });
  };

  reactOnPost = async (
    parent: unknown,
    args: { postId: string; reaction: ReactionEnum },
    ctx: any,
  ): Promise<IPost> => {
    const { user } = await GQLAuhtentication({
      req: ctx.req,
    });

    const { postId: validatedPostId, reaction: validatedReaction } =
      await GQLValidation<{
        postId: string;
        reaction: ReactionEnum;
      }>(validators.reactOnPost, args, ctx);

    return await this.postService.react(
      user,
      { postId: validatedPostId },
      { reaction: validatedReaction },
    );
  };
}

export default new PostResolver();
