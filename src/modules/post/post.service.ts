import { BadRequestException, NotfoundException } from "../../common/exception";
import { IPaginate, IPost } from "../../common/interface";
import {
  followRepository,
  FollowRepository,
  postRepository,
  PostRepository,
  userRepository,
  UserRepository,
} from "../../common/repository";
import { FileType, idType } from "../../common/types";
import { HPost, HUser } from "../../DB/models";
import { AccountPrivacyEnum, NotificationTypeEnum } from "../../common/enum";
import { CreatePostDto, UpdatePostDto } from "./post.dto";
import {
  cloudService,
  CloudService,
  notificationService,
  NotificationService,
} from "../../common/services";
import { createOtp, toObjectId } from "../../common/utils";

export class PostService {
  private readonly cloudService: CloudService;
  private readonly notificationService: NotificationService;
  private readonly postRepository: PostRepository;
  private readonly userRepository: UserRepository;
  private readonly followRepository: FollowRepository;
  constructor() {
    this.cloudService = cloudService;
    this.notificationService = notificationService;
    this.postRepository = postRepository;
    this.userRepository = userRepository;
    this.followRepository = followRepository;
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

    if (post.mentions?.length) {
      await this.notificationService.sendNotifications({
        tokens: post.mentions as idType[],
        notificationType: NotificationTypeEnum.POST_MENTION,
      });
    }

    if (user.friends.length) {
      await this.notificationService.sendNotifications({
        tokens: user.friends as idType[],
        notificationType: NotificationTypeEnum.POST_ADDED,
      });
    }

    const followers = await this.followRepository.find({
      filter: {
        followingId: user._id,
      },
    });

    if (followers.length) {
      await this.notificationService.sendNotifications({
        tokens: followers.map((follower) => follower._id),
        notificationType: NotificationTypeEnum.POST_ADDED,
      });
    }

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
                    "$mentions",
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
    });

    if (!uPost) {
      if (updatedPost.attachments.length) {
        await this.cloudService.deleteAssets({ Keys: updatedPost.attachments });
      }
      throw new NotfoundException("Invalid post");
    }

    if (removeAttachments.length) {
      await this.cloudService.deleteAssets({ Keys: removeAttachments });
    }

    return uPost.toJSON();
  }

  async getAllUserPosts({ user }: { user: HUser }): Promise<IPaginate<IPost>> {
    const { docsCount, totalPages, limit, currentPage, docs } =
      await this.postRepository.paginate({
        filter: {
          authorId: user._id,
        },
        options: {
          populate: {
            path: "author",
            select: "firstName lastName image",
          },
        },
      });

    return { docsCount, totalPages, limit, currentPage, docs };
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

  async deletePost({
    user,
    postId,
  }: {
    user: HUser;
    postId: idType;
  }): Promise<any> {
    // const { modifiedCount } = await this.postRepository.updateOne({
    //   filter: {
    //     _id: postId,
    //     author: user._id,
    //   },
    //   update: {
    //     status: PostStatusEnum.ARCHIVED,
    //   },
    // });
    // if (!modifiedCount) {
    //   throw new NotfoundException("Post not found");
    // }
    // return "Post deleted successfully";
  }
}

export default new PostService();
