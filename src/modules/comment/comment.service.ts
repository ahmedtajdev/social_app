import { BadRequestException, NotfoundException } from "../../common/exception";
import { IComment, IPaginate, IPost } from "../../common/interface";
import {
  followRepository,
  FollowRepository,
  userRepository,
  UserRepository,
  commentRepository,
  CommentRepository,
  commentReactionRepository,
  PostRepository,
  postRepository,
  NotificationRepository,
  notificationRepository,
} from "../../common/repository";
import { FileType, idType } from "../../common/types";
import { HComment, HPost, HUser } from "../../DB/models";
import {
  AccountPrivacyEnum,
  CommentStatusEnum,
  NotificationTypeEnum,
  PostPrivacyEnum,
} from "../../common/enum";
import {
  CreateCommentDto,
  listCommentRepliesDto,
  ListDto,
  ReactDto,
  ReplyCommentDto,
  UpdateCommentDto,
} from "./comment.dto";
import {
  cloudService,
  CloudService,
  pushNotificationService,
  PushNotificationService,
} from "../../common/services";
import { createOtp, toObjectId } from "../../common/utils";
import { _QueryFilter, AnyKeys } from "mongoose";
import { CommentReactionRepository } from "../../common/repository/comment_reaction.repository";
import { postService, PostService } from "../post";
import notificationService, {
  NotificationService,
} from "../notification/notification.service";

export interface IListComments {
  comments: IPaginate<IComment>;
  replies: IPaginate<IComment>;
}

export class CommentService {
  private readonly cloudService: CloudService;
  private readonly notificationService: NotificationService;
  private readonly pushNotificationService: PushNotificationService;
  private readonly postService: PostService;
  private readonly commentRepository: CommentRepository;
  private readonly commentReactionRepository: CommentReactionRepository;
  private readonly userRepository: UserRepository;
  private readonly followRepository: FollowRepository;
  private readonly notificationRepository: NotificationRepository;
  constructor() {
    this.cloudService = cloudService;
    this.pushNotificationService = pushNotificationService;
    this.notificationService = notificationService;
    this.postService = postService;
    this.commentRepository = commentRepository;
    this.commentReactionRepository = commentReactionRepository;
    this.userRepository = userRepository;
    this.followRepository = followRepository;
    this.notificationRepository = notificationRepository;
  }

  async create(
    { content, mentions, postId }: CreateCommentDto["body"],
    {
      parentComment,
      targetPost,
    }: { parentComment?: HComment; targetPost?: IPost },
    user: HUser,
    files: FileType[],
  ): Promise<IComment> {
    console.log({ parentComment });

    const post: HPost | IPost =
      targetPost ?? (await this.postService.getPost({ postId, user }));

    const folderId = parentComment?.folderId ?? createOtp();

    let attachments: string[] = [];
    if (
      mentions?.length &&
      (await this.userRepository.find({ filter: { _id: { $in: mentions } } }))
        .length !== mentions.length
    ) {
      throw new NotfoundException("Some of mentioned accounts not exist");
    }

    if (files?.length) {
      attachments = await this.cloudService.uploadAssets({
        files,
        path: `Post/${post.folderId}/Comments/${folderId}`,
      });
    }

    console.log("uploaded");

    const comment = await this.commentRepository.createOne({
      data: {
        commentId: parentComment ? parentComment._id : undefined,
        postId,
        folderId,
        content,
        attachments,
        createdBy: user._id,
        mentions,
      },
    });

    const postComments = await this.commentRepository.find({
      filter: {
        postId: post._id,
        createdBy: { $ne: user._id },
      },
      options: {
        projection: "createdBy",
      },
    });

    await Promise.all([
      this.notificationService.create({
        user,
        receiverId: post.createdBy.toString(),
        type: NotificationTypeEnum.POST_COMMENT,
      }),
      ...(comment.mentions ?? []).map((mention) =>
        this.notificationService.create({
          user,
          receiverId: mention.toString(),
          type: NotificationTypeEnum.POST_MENTION,
        }),
      ),
      ...postComments.map((comment) =>
        this.notificationService.create({
          user,
          receiverId: comment.createdBy.toString(),
          type: NotificationTypeEnum.POST_COMMENT,
        }),
      ),
    ]);

    await Promise.allSettled([
      this.pushNotificationService.sendNotifications({
        tokens: (comment.mentions as idType[]) ?? [],
        notificationType: NotificationTypeEnum.POST_MENTION,
      }),
      this.pushNotificationService.sendNotifications({
        tokens: [
          ...postComments.map((comment) => comment.createdBy as idType),
          post.createdBy as idType,
        ],
        notificationType: NotificationTypeEnum.POST_COMMENT,
      }),
    ]);

    return comment.toJSON();
  }

  async reply(
    { content, mentions, postId, commentId }: ReplyCommentDto["body"],
    user: HUser,
    files: FileType[],
  ): Promise<IComment> {
    const parentComment = await this.commentRepository.findOne({
      filter: {
        _id: commentId,
        postId,
      },
      options: {
        populate: [
          {
            path: "postId",
            match: this.postService.getPostPrivacyFilter(user),
          },
        ],
      },
    });

    console.log({ parentComment });

    if (!parentComment?.postId) {
      throw new NotfoundException("Comment not found");
    }

    return await this.create(
      { content, mentions, postId },
      { parentComment, targetPost: parentComment.postId as IPost },
      user,
      files,
    );
  }

  async list(
    user: HUser,
    { postId }: ListDto["params"],
    { page, limit }: ListDto["query"],
  ): Promise<{ comments: IPaginate<IComment>; replies: IPaginate<IComment> }> {
    const post = await this.postService.getPost({ postId, user });

    const comments = await this.commentRepository.paginate({
      filter: {
        postId: post._id,
        commentId: null,
      },
      page,
      limit,
    });

    const commentIds = comments.docs.map((comment) => comment._id);

    const replies = await this.commentRepository.paginate({
      filter: {
        commentId: { $in: commentIds },
      },
    });

    return { comments, replies };
  }

  async listCommentReplies(
    user: HUser,
    { postId, commentId }: listCommentRepliesDto["params"],
    { page, limit }: listCommentRepliesDto["query"],
  ): Promise<IPaginate<IComment>> {
    const post = await this.postService.getPost({ postId, user });
    return await this.commentRepository.paginate({
      filter: {
        postId: post._id,
        commentId,
      },
      page,
      limit,
    });
  }

  async update(
    { postId, commentId }: UpdateCommentDto["params"],
    {
      content,
      mentions = [],
      removeMentions = [],
      removeAttachments = [],
    }: UpdateCommentDto["body"],
    user: HUser,
    files: FileType[] = [],
  ): Promise<IComment> {
    const post = await this.postService.getPost({ postId, user });
    const comment = await this.commentRepository.findOne({
      filter: {
        _id: commentId,
        createdBy: user._id,
      },
    });

    if (!comment) {
      throw new NotfoundException("Comment not found");
    }

    if (
      mentions?.length &&
      (await this.userRepository.find({ filter: { _id: { $in: mentions } } }))
        .length !== mentions.length
    ) {
      throw new NotfoundException("Some of mentioned accounts not exist");
    }

    removeAttachments = removeAttachments.filter((attachment) =>
      comment.attachments.includes(attachment),
    );

    const commentAttachmentsLength: number =
      comment.attachments.length + files.length - removeAttachments.length;

    if (commentAttachmentsLength > 3) {
      throw new BadRequestException(
        "comment cannot hold more than three files",
      );
    }

    const updatedcomment = {} as IComment;

    updatedcomment.content = content ?? comment.content;

    if (!updatedcomment.content.length && commentAttachmentsLength < 1) {
      throw new BadRequestException("Comment cannot be empty");
    }

    if (files.length) {
      updatedcomment.attachments = await this.cloudService.uploadAssets({
        files,
        path: `Post/${post.folderId}/Comments/${comment.folderId}`,
      });
    }

    const uComment = await this.commentRepository.findOneAndUpdate({
      filter: {
        _id: comment._id,
        createdBy: user._id,
        $expr: {
          $lte: [
            {
              $size: {
                $setUnion: [
                  {
                    $setDifference: [
                      { $ifNull: ["$attachments", []] },
                      removeAttachments,
                    ],
                  },
                  updatedcomment.attachments ?? [],
                ],
              },
            },
            3,
          ],
        },
      },
      update: [
        {
          $set: {
            content: updatedcomment.content,
            mentions: {
              $setUnion: [
                {
                  $setDifference: [
                    { $ifNull: ["$mentions", []] },
                    removeMentions.map((mention) => toObjectId(mention)),
                  ],
                },
                mentions.map((mention) => toObjectId(mention)),
              ],
            },
            attachments: {
              $setUnion: [
                {
                  $setDifference: [
                    "$attachments",
                    removeAttachments.map((attachment) =>
                      toObjectId(attachment),
                    ),
                  ],
                },
                updatedcomment.attachments,
              ],
            },
          },
        },
      ],
    });

    if (!uComment) {
      if (updatedcomment.attachments?.length) {
        await this.cloudService.deleteAssets({
          Keys: updatedcomment.attachments,
        });
      }
      throw new NotfoundException("Invalid comment");
    }

    if (removeAttachments.length) {
      await this.cloudService.deleteAssets({ Keys: removeAttachments });
    }

    return uComment.toJSON();
  }

  async delete(
    user: HUser,
    { postId, commentId }: UpdateCommentDto["params"],
  ): Promise<string> {
    const post = await this.postService.getPost({ postId, user });

    const isPostCreator = user._id.equals(post.createdBy as idType);
    const comment = await this.commentRepository.findOneAndUpdate({
      filter: {
        _id: commentId,
        postId: post._id,
        ...(isPostCreator ? {} : { createdBy: user._id }),
      },
      update: {
        status: CommentStatusEnum.DELETED,
      },
    });

    if (!comment) {
      throw new NotfoundException("Comment not found");
    }

    let currentIds: idType[] = [comment._id]; // [commentId]

    while (currentIds.length) {
      const replies = await this.commentRepository.find({
        filter: {
          commentId: { $in: currentIds },
          postId,
        },
        options: {
          projection: "_id",
        },
      });

      const replyIds = replies.map((reply) => reply._id);

      await this.commentRepository.updateMany({
        filter: {
          _id: { $in: currentIds },
        },
        update: {
          status: CommentStatusEnum.DELETED,
        },
      });

      await this.commentRepository.updateMany({
        filter: {
          postId,
          commentId: comment._id,
        },
        update: {
          status: CommentStatusEnum.DELETED,
        },
      });

      currentIds = replyIds;
    }

    return "Comment and replies deleted successfully";
  }
}

export default new CommentService();
