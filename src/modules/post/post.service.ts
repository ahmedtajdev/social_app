import { BadRequestException, NotfoundException } from "../../common/exception";
import { IPaginate, IPost, IUser } from "../../common/interface";
import {
  commentRepository,
  CommentRepository,
  followRepository,
  FollowRepository,
  postReactionRepository,
  PostReactionRepository,
  postRepository,
  PostRepository,
  userRepository,
  UserRepository,
} from "../../common/repository";
import { FileType, idType } from "../../common/types";
import { HPost, HUser } from "../../DB/models";
import {
  AccountPrivacyEnum,
  CommentStatusEnum,
  NotificationTypeEnum,
  PostPrivacyEnum,
  PostStatusEnum,
} from "../../common/enum";
import { CreatePostDto, ListDto, ReactDto, UpdatePostDto } from "./post.dto";
import {
  cloudService,
  CloudService,
  pushNotificationService,
  PushNotificationService,
} from "../../common/services";
import { createOtp, toObjectId } from "../../common/utils";
import { _QueryFilter, AnyKeys } from "mongoose";
import commentService, { CommentService } from "../comment/comment.service";
import notificationService, {
  NotificationService,
} from "../notification/notification.service";
import { realtimeGateway, RealtimeGateway } from "../realtime";

const postPopulate = [
  { path: "createdBy", populate: { path: "friends" } },
  { path: "sharedBy", populate: { path: "friends" } },
  { path: "mentions", populate: { path: "friends" } },
];

export class PostService {
  private readonly cloudService: CloudService;
  private readonly pushNotificationService: PushNotificationService;
  private readonly postRepository: PostRepository;
  private readonly commentRepository: CommentRepository;
  private readonly postReactionRepository: PostReactionRepository;
  private readonly notificationService: NotificationService;
  private readonly commentService: CommentService;
  private readonly userRepository: UserRepository;
  private readonly followRepository: FollowRepository;
  private readonly realtimeGateway: RealtimeGateway;
  constructor() {
    this.cloudService = cloudService;
    this.pushNotificationService = pushNotificationService;
    this.commentService = commentService;
    this.postRepository = postRepository;
    this.commentRepository = commentRepository;
    this.postReactionRepository = postReactionRepository;
    this.userRepository = userRepository;
    this.followRepository = followRepository;
    this.notificationService = notificationService;
    this.realtimeGateway = realtimeGateway;
  }

  getPostPrivacyFilter(user: HUser): AnyKeys<_QueryFilter<IPost>> {
    return {
      $or: [
        { privacy: PostPrivacyEnum.PUBLIC },
        { privacy: PostPrivacyEnum.ONLY_ME, createdBy: user._id },
        {
          privacy: PostPrivacyEnum.FRIENDS,
          createdBy: { $in: [user._id, ...user.friends] },
        },
      ],
    };
  }

  async getPost({
    postId,
    user,
  }: {
    postId: string | idType;
    user: HUser;
  }): Promise<IPost> {
    const post = await this.postRepository.findOne({
      filter: {
        _id: postId,
        ...this.getPostPrivacyFilter(user),
      },
      options: {
        populate: postPopulate,
      },
    });

    if (!post) {
      throw new NotfoundException("Post not found");
    }

    return post.toJSON();
  }

  async create(
    { content, mentions, privacy, allowShare }: CreatePostDto["body"],
    user: HUser,
    files: FileType[],
  ): Promise<IPost> {
    const folderId = createOtp();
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
        path: `Post/${folderId}`,
      });
    }

    const post = await this.postRepository.createOne({
      data: {
        folderId,
        content,
        attachments,
        allowShare,
        createdBy: user._id,
        mentions,
        privacy,
      },
    });

    const followers = await this.followRepository.find({
      filter: {
        followingId: user._id,
      },
    });

    await Promise.all([
      (post.mentions ?? []).map((mention) =>
        this.notificationService.create({
          user,
          receiverId: mention._id.toString(),
          type: NotificationTypeEnum.POST_MENTION,
        }),
      ),
      user.friends.map((friend) =>
        this.notificationService.create({
          user,
          receiverId: friend._id.toString(),
          type: NotificationTypeEnum.POST_ADDED,
        }),
      ),
      followers.map((follower) =>
        this.notificationService.create({
          user,
          receiverId: follower._id.toString(),
          type: NotificationTypeEnum.POST_ADDED,
        }),
      ),
    ]);

    await Promise.allSettled([
      this.pushNotificationService.sendNotifications({
        tokens: (post.mentions as idType[]) ?? [],
        notificationType: NotificationTypeEnum.POST_MENTION,
      }),
      this.pushNotificationService.sendNotifications({
        tokens: [
          ...user.friends.map((friend) => friend._id),
          ...followers.map((follower) => follower._id),
        ],
        notificationType: NotificationTypeEnum.POST_ADDED,
      }),
    ]);

    return post.toJSON();
  }

  async update(
    { postId }: UpdatePostDto["params"],
    {
      content,
      privacy,
      allowShare,
      mentions = [],
      removeMentions = [],
      removeAttachments = [],
    }: UpdatePostDto["body"],
    user: HUser,
    files: FileType[] = [],
  ): Promise<IPost> {
    const post = await this.postRepository.findOne({
      filter: {
        _id: postId,
        createdBy: user._id,
      },
    });

    if (!post) {
      throw new NotfoundException("Invalid postId");
    }

    if (
      mentions?.length &&
      (await this.userRepository.find({ filter: { _id: { $in: mentions } } }))
        .length !== mentions.length
    ) {
      throw new NotfoundException("Some of mentioned accounts not exist");
    }

    removeAttachments = removeAttachments.filter((attachment) =>
      post.attachments.includes(attachment),
    );

    const postAttachmentsLength: number =
      post.attachments.length + files.length - removeAttachments.length;

    if (postAttachmentsLength > 3) {
      throw new BadRequestException("Post cannot hold more than three files");
    }

    const updatedPost = {} as IPost;

    updatedPost.privacy = privacy ?? post.privacy;
    updatedPost.allowShare = allowShare ?? post.allowShare;
    updatedPost.content = content ?? post.content;

    if (!updatedPost.content.length && postAttachmentsLength < 1) {
      throw new BadRequestException("Post cannot be empty");
    }

    if (files.length) {
      updatedPost.attachments = await this.cloudService.uploadAssets({
        files,
        path: `Post/${post.folderId}`,
      });
    }

    const uPost = await this.postRepository.findOneAndUpdate({
      filter: {
        _id: post._id,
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
                  updatedPost.attachments ?? [],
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
            content: updatedPost.content,
            allowShare: updatedPost.allowShare,
            privacy: updatedPost.privacy,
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
                updatedPost.attachments,
              ],
            },
          },
        },
      ],
      options: {
        populate: postPopulate,
      },
    });

    if (!uPost) {
      if (updatedPost.attachments?.length) {
        await this.cloudService.deleteAssets({ Keys: updatedPost.attachments });
      }
      throw new NotfoundException("Invalid post");
    }

    if (removeAttachments.length) {
      await this.cloudService.deleteAssets({ Keys: removeAttachments });
    }

    return uPost.toJSON();
  }

  async list(
    user: HUser,
    { page, limit, search }: ListDto["query"],
  ): Promise<IPaginate<IPost>> {
    return await this.postRepository.paginate({
      filter: this.getPostPrivacyFilter(user),
      options: {
        populate: [
          {
            path: "comments",
            match: { commentId: { $exists: false } },
            populate: [{ path: "replies" }],
          },
        ],
      },
      page,
      limit,
    });
  }

  async react(
    user: HUser,
    { postId }: ReactDto["params"],
    { reaction }: ReactDto["body"],
  ): Promise<any> {
    const post = await this.postRepository.findOne({
      filter: {
        _id: postId,
        ...this.getPostPrivacyFilter(user),
      },
      options: {
        populate: postPopulate,
      },
    });

    if (!post) {
      throw new NotfoundException("Post not found");
    }

    const receiverSocketIds =
      (await this.realtimeGateway.realtimeService.getSockets({
        userId: (post.createdBy as IUser)._id,
      })) ?? [];

    if (receiverSocketIds.length) {
      this.realtimeGateway
        .getIo()
        .to(receiverSocketIds)
        .emit("likePost", { postId, user, reaction });
    }

    const removed = await this.postReactionRepository.findOneAndDelete({
      filter: {
        userId: user._id,
        postId,
        reaction,
      },
    });

    if (removed) {
      await this.postRepository.updateOne({
        filter: {
          _id: postId,
        },
        update: {
          $inc: { reactionsCount: -1 },
          [`reactionCount.${reaction}`]: -1,
        },
      });

      return {
        action: "REMOVED",
        reaction: null,
      };
    }

    const previousReaction = await this.postReactionRepository.findOneAndUpdate(
      {
        filter: {
          postId,
          userId: user._id,
        },
        update: {
          $set: { reaction },
          $setOnInsert: { postId, userId: user._id },
        },
        options: {
          upsert: true,
          returnDocument: "before",
          runValidators: true,
        },
      },
    );

    if (previousReaction) {
      await this.postRepository.updateOne({
        filter: {
          _id: postId,
        },
        update: {
          $inc: {
            [`reactionCounts.${previousReaction.reaction}`]: -1,
            [`reactionCounts.${reaction}`]: 1,
          },
        },
      });
      return {
        action: "UPDATED",
        reaction,
      };
    }

    await this.postRepository.updateOne({
      filter: {
        _id: postId,
      },
      update: {
        reactionsCount: 1,
        [`reactionCounts.${reaction}`]: 1,
      },
    });

    return {
      action: "CREATED",
      reaction,
    };
  }

  async reactPipeline(
    user: HUser,
    { postId }: ReactDto["params"],
    { reaction }: ReactDto["body"],
  ): Promise<IPost> {
    const post = await this.postRepository.findOneAndUpdate({
      filter: {
        _id: postId,
        ...this.getPostPrivacyFilter(user),
      },
      update: [
        {
          $set: {
            reactions: {
              $let: {
                vars: {
                  userReactions: {
                    // userReactions = [{reaction: reaction, createdBy: user._id}] or []
                    $filter: {
                      input: "$reactions",
                      as: "item",
                      cond: {
                        $eq: ["$$item.createdBy", user._id],
                      },
                    },
                  },
                },
                in: {
                  $cond: [
                    {
                      $gt: [{ $size: "$$userReactions" }, 0],
                    },
                    {
                      $cond: [
                        {
                          $eq: [
                            { $first: "$$userReactions.reaction" },
                            reaction,
                          ],
                        },
                        {
                          $filter: {
                            input: "$reactions",
                            as: "item",
                            cond: { $ne: ["$$item.createdBy", user._id] },
                          },
                        },
                        {
                          $map: {
                            input: "$reactions",
                            as: "item",
                            in: {
                              $cond: [
                                { $eq: ["$$item.createdBy", user._id] },
                                {
                                  $mergeObjects: [
                                    "$$item",
                                    {
                                      reaction,
                                      updatedAt: "$$NOW",
                                    },
                                  ],
                                },
                                "$$item",
                              ],
                            },
                          },
                        },
                      ],
                    },
                    {
                      $concatArrays: [
                        "$reactions",
                        [
                          {
                            createdBy: user._id,
                            reaction,
                            createdAt: "$$NOW",
                            updatedAt: "$$NOW",
                          },
                        ],
                      ],
                    },
                  ],
                },
              },
            },
          },
        },
      ],
    });

    if (!post) {
      throw new NotfoundException("Post not found");
    }

    const receiverSocketIds =
      (await this.realtimeGateway.realtimeService.getSockets({
        userId: (post.createdBy as IUser)._id,
      })) ?? [];

    if (receiverSocketIds.length) {
      this.realtimeGateway
        .getIo()
        .to(receiverSocketIds)
        .emit("likePost", { postId, user, reaction });
    }

    const followers = await this.followRepository.find({
      filter: {
        followingId: user._id,
      },
    });

    await Promise.allSettled([
      this.pushNotificationService.sendNotifications({
        tokens: (post.mentions as idType[]) ?? [],
        notificationType: NotificationTypeEnum.POST_MENTION,
      }),
      this.pushNotificationService.sendNotifications({
        tokens: user.friends as idType[],
        notificationType: NotificationTypeEnum.POST_ADDED,
      }),
      this.pushNotificationService.sendNotifications({
        tokens: followers.map((follower) => follower._id),
        notificationType: NotificationTypeEnum.POST_ADDED,
      }),
    ]);

    return post.toJSON();
  }

  async getPostById({
    user,
    postId,
  }: {
    user: HUser;
    postId: idType;
  }): Promise<any> {
    // const post = await this.postRepository.findById({
    //   id: postId,
    //   options: {
    //     populate: {
    //       path: "author",
    //       select: "firstName lastName image",
    //     },
    //   },
    // });
    // if (!post) {
    //   throw new NotfoundException("Post not found");
    // }
    // const author = await this.userRepository.findOne({
    //   filter: { _id: post.createdBy },
    // });
    // if (!author) {
    //   throw new NotfoundException("Author not found");
    // }
    // if (
    //   author.accountPrivacy === AccountPrivacyEnum.PRIVATE &&
    //   !user._id.equals(author._id)
    // ) {
    //   const follow = await this.followRepository.findOne({
    //     filter: {
    //       followerId: user._id,
    //       followingId: author._id,
    //     },
    //   });
    //   if (!follow) {
    //     throw new NotfoundException("Post not found");
    //   }
    // }
    // return post.toJSON();
  }

  async delete(
    user: HUser,
    { postId }: UpdatePostDto["params"],
  ): Promise<string> {
    const post = await this.postRepository.findOneAndUpdate({
      filter: {
        _id: postId,
        createdBy: user._id,
      },
      update: {
        status: CommentStatusEnum.DELETED,
      },
    });

    if (!post) {
      throw new NotfoundException("Post not found");
    }

    const comments = await this.commentRepository.find({
      filter: {
        postId,
      },
    });

    await Promise.all(
      comments.map((comment) =>
        this.commentService.delete(user, {
          postId,
          commentId: comment._id.toString(),
        }),
      ),
    );

    return "Post deleted successfully";
  }
}

export default new PostService();
