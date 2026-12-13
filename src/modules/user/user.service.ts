import {
  AccountPrivacyEnum,
  ChatTypeEnum,
  EmailSubjectEnum,
  EmailTitleEnum,
  FollowRequestStatusEnum,
  FriendRequestStatusEnum,
  LogoutEnum,
  ProcessFollowRequestStatusEnum,
} from "../../common/enum";
import {
  BadRequestException,
  ConflictException,
  NotfoundException,
  UnauthorizedException,
} from "../../common/exception";
import {
  IChat,
  IFriendRequest,
  IPaginate,
  IUser,
} from "../../common/interface";
import { compare, decrypt, encrypt, hash } from "../../common/security";
import authenticationService from "../authentication/authentication.service";
import mongoose from "mongoose";
import { userEmailKey } from "../../common/utils";
import { ACCESS_TOKEN_EXPIRES_IN } from "../../config";
import {
  chatRepository,
  ChatRepository,
  followRepository,
  FollowRepository,
  followRequestRepository,
  FollowRequestRepository,
  friendRequestRepository,
  FriendRequestRepository,
  userRepository,
  UserRepository,
} from "../../common/repository";
import {
  UpdatePasswordDto,
  updateProfileDto,
  verifyEnableTwoStepVerificationCodeDto,
} from "../authentication/authentication.dto";
import {
  CacheService,
  cacheService,
  cloudService,
  CloudService,
  JwtPayloadType,
  pushNotificationService,
  PushNotificationService,
  tokenService,
  TokenService,
} from "../../common/services";
import { IProfile, IUserPreview } from "./user.interface";
import { FileType, idType } from "../../common/types";
import { HUser } from "../../DB/models";
import { AcceptFriendRequestDto, SendFriendRequestDto } from "./user.dto";

export class UserService {
  private readonly userRepository: UserRepository;
  private readonly friendRequestRepository: FriendRequestRepository;
  private readonly followRepository: FollowRepository;
  private readonly followRequestRepository: FollowRequestRepository;
  private readonly cacheService: CacheService;
  private readonly tokenService: TokenService;
  private readonly cloudService: CloudService;
  private readonly pushNotificationService: PushNotificationService;
  private readonly chatRepository: ChatRepository;
  constructor() {
    this.userRepository = userRepository;
    this.friendRequestRepository = friendRequestRepository;
    this.followRepository = followRepository;
    this.followRequestRepository = followRequestRepository;
    this.cacheService = cacheService;
    this.tokenService = tokenService;
    this.cloudService = cloudService;
    this.pushNotificationService = pushNotificationService;
    this.chatRepository = chatRepository;
  }

  async getProfile(user: HUser): Promise<{ user: IUser; groups: IChat[] }> {
    const phone = user.phone ? await decrypt(user.phone) : undefined;

    const profile = await this.userRepository.findOne({
      filter: {
        _id: user._id,
      },
      options: {
        projection:
          "firstName lastName username email image coverImage followersCount followingCount friends",

        populate: [
          { path: "friends", select: "firstName lastName username image" },
        ],
      },
    });

    if (!profile) {
      throw new NotfoundException("Profile not found");
    }

    const groups = await this.chatRepository.find({
      filter: {
        participants: { $elemMatch: { $eq: user._id } },
        type: ChatTypeEnum.GROUP,
      },
    });

    return { user: profile.toJSON(), groups };
  }

  async userProfilePreview({
    user,
    profileId,
  }: {
    user: HUser;
    profileId: idType;
  }): Promise<
    | IUser
    | {
        user: IUser;
        groups: IChat[];
      }
  > {
    if (profileId.equals(user._id)) {
      return await this.getProfile(user);
    }

    const profile = await this.userRepository.findById({
      id: profileId,
      projection: "firstName lastName image followersCount followingCount",
    });

    if (!profile) {
      throw new NotfoundException("Profile not found");
    }

    return profile.toJSON();
  }

  async updateProfile(
    user: HUser,
    updates: updateProfileDto["body"],
  ): Promise<{
    user: IUser;
    groups: IChat[];
  }> {
    for (const [key, value] of Object.entries(updates)) {
      if (key === "phone") {
        user.set(key, await encrypt(value as string));
      } else {
        user.set(key, value);
      }
    }

    await user.save();

    return await this.getProfile(user);
  }

  async profileImage({ file, user }: { file: FileType; user: HUser }): Promise<{
    user: IUser;
    groups: IChat[];
  }> {
    const oldImage = user.image;
    user.image = await this.cloudService.uploadAsset({
      file,
      path: `User/${user._id.toString()}/Profile`,
    });
    await user.save();

    if (oldImage?.length) {
      await this.cloudService.deleteAsset({ Key: oldImage });
    }

    return await this.getProfile(user);
  }

  async coverImages({
    files,
    user,
  }: {
    files: FileType[];
    user: HUser;
  }): Promise<{
    user: IUser;
    groups: IChat[];
  }> {
    const oldCoverImages = user.coverImages || [];
    user.coverImages = await this.cloudService.uploadAssets({
      files,
      path: `User/${user._id.toString()}/Cover`,
    });

    if (oldCoverImages.length) {
      await this.cloudService.deleteAssets({ Keys: oldCoverImages });
    }
    await user.save();

    return await this.getProfile(user);
  }

  async rotateToken({
    payload,
    user,
    issuer,
  }: {
    payload: JwtPayloadType;
    user: HUser;
    issuer: string;
  }) {
    const accessExpiresIn = (payload.iat + ACCESS_TOKEN_EXPIRES_IN) * 1000;
    const currentTime = Date.now();

    if (currentTime < accessExpiresIn) {
      throw new ConflictException(
        "Sorry we cannot create new login credentials while current access token still within valid time",
      );
    }

    const data = this.tokenService.createLoginCredentials({
      user,
      issuer,
    });
    await this.tokenService.createRevokeToken({ payload });
    return data;
  }

  async enableTwoStepVerification(user: IUser) {
    try {
      if (user.isTwoStepVerificationEnabled) {
        throw new ConflictException("Two Step Verification already enabled");
      }

      await authenticationService.sendEmailOtp({
        email: user.email,
        subject: EmailSubjectEnum.ENABLE_TWO_STEP_VERIFICATION,
        title: EmailTitleEnum.ENABLE_TWO_STEP_VERIFICATION,
      });

      return "OTP sent to your email, please check your email and verify the OTP to enable Two Step Verification";
    } catch (error) {
      throw error;
    }
  }

  async verifyEnableTwoStepVerificationCode(
    user: HUser,
    body: verifyEnableTwoStepVerificationCodeDto["body"],
  ) {
    try {
      const { otp } = body;
      const hashOtp = await this.cacheService.get({
        key: userEmailKey({
          email: user.email,
          subject: EmailSubjectEnum.ENABLE_TWO_STEP_VERIFICATION,
        }),
      });

      if (!hashOtp || !(await compare(otp, hashOtp))) {
        throw new ConflictException("Invalid OTP");
      }

      user.isTwoStepVerificationEnabled = true;
      await user.save();

      await this.cacheService.del({
        keys: await this.cacheService.keys({
          prefix: userEmailKey({
            email: user.email,
            subject: EmailSubjectEnum.ENABLE_TWO_STEP_VERIFICATION,
          }),
        }),
      });

      return "Two Step Verification enabled successfully";
    } catch (error) {
      throw error;
    }
  }

  async updatePassword(
    user: HUser,
    payload: JwtPayloadType,
    body: UpdatePasswordDto["body"],
  ) {
    try {
      const { currentPassword, newPassword } = body;

      const isCurrentPasswordCorrect = await compare(
        currentPassword,
        user.password,
      );

      if (!isCurrentPasswordCorrect) {
        throw new UnauthorizedException("Unauthorized user");
      }

      user.password = await hash(newPassword);
      await user.save();
      await this.logout({ payload, user, action: LogoutEnum.ALL });

      return "Password updated successfully";
    } catch (error) {
      throw error;
    }
  }

  async logout({
    payload,
    user,
    action = LogoutEnum.DEVICE,
  }: {
    payload: JwtPayloadType;
    user: HUser;
    action?: LogoutEnum;
  }) {
    switch (action) {
      case LogoutEnum.ALL:
        user.changeCredentialsTime = new Date();
        await user.save();
        await this.cacheService.del({
          keys: [
            ...(await this.cacheService.keys({
              prefix: this.tokenService.userBaseRevokeTokenKey({
                userId: payload.sub,
              }),
            })),
            this.pushNotificationService.key({ userId: user._id }),
          ],
        });
        return "Logout from all devices successfully";

      case LogoutEnum.DEVICE:
        await this.tokenService.createRevokeToken({ payload });
        return "Logout from current device successfully";
      default:
        throw new BadRequestException("Invalid action");
    }
  }

  async sendFollowRequest({
    user,
    targetUser,
  }: {
    user: HUser;
    targetUser: HUser;
  }) {
    try {
      await this.followRequestRepository.createOne({
        data: {
          senderId: user._id,
          receiverId: targetUser._id,
        },
      });
      return `Follow request sent to ${targetUser.firstName} ${targetUser.lastName}`;
    } catch (error: any) {
      if (error.code === 11000) {
        throw new BadRequestException(
          "You already sent a follow request to this user",
        );
      }
      throw error;
    }
  }

  async createFollow({ user, targetUser }: { user: HUser; targetUser: HUser }) {
    try {
      await this.followRepository.createOne({
        data: {
          followerId: user._id,
          followingId: targetUser._id,
        },
      });
    } catch (error: any) {
      if (error.code === 11000) {
        throw new BadRequestException("You are already following this user");
      }
      throw error;
    }

    user.followingCount++;
    targetUser.followersCount++;
    await Promise.all([user.save(), targetUser.save()]);

    return `You are now following ${targetUser.firstName} ${targetUser.lastName}`;
  }

  async follow({ user, targetUserId }: { user: HUser; targetUserId: idType }) {
    const targetUser = await this.userRepository.findOne({
      filter: { _id: targetUserId, confirmEmail: { $exists: true } },
    });

    if (!targetUser) {
      throw new NotfoundException("User not found");
    }

    if (user._id.equals(targetUser._id)) {
      throw new BadRequestException("You cannot follow yourself");
    }

    if (targetUser.accountPrivacy === AccountPrivacyEnum.PRIVATE) {
      return await this.sendFollowRequest({ user, targetUser });
    }

    return await this.createFollow({ user, targetUser });
  }

  async unfollow({
    user,
    targetUserId,
  }: {
    user: HUser;
    targetUserId: idType;
  }) {
    const targetUser = await this.userRepository.findOne({
      filter: { _id: targetUserId, confirmEmail: { $exists: true } },
    });

    if (!targetUser) {
      throw new NotfoundException("User not found");
    }

    if (user._id.equals(targetUser._id)) {
      throw new BadRequestException("You cannot unfollow yourself");
    }

    const [f_result, r_result] = await Promise.all([
      this.followRepository.deleteOne({
        filter: {
          followerId: user._id,
          followingId: targetUser._id,
        },
      }),
      this.followRequestRepository.deleteOne({
        filter: {
          senderId: user._id,
          receiverId: targetUser._id,
        },
      }),
    ]);

    if (!f_result.deletedCount || !r_result.deletedCount) {
      throw new BadRequestException("You are not following this user");
    }

    user.followingCount--;
    targetUser.followersCount--;

    await Promise.all([user.save(), targetUser.save()]);

    return `You unfollowed ${targetUser.firstName} ${targetUser.lastName}`;
  }

  async getUserFollowers({
    user,
    targetUserId,
    resultLimit = 10,
    filter = {},
  }: {
    user: HUser;
    targetUserId: idType;
    resultLimit?: number;
    filter?: mongoose._QueryFilter<IUser>;
  }): Promise<IPaginate<IUserPreview>> {
    const targetUser = await this.userRepository.findOne({
      filter: { _id: targetUserId, confirmEmail: { $exists: true } },
    });

    if (!targetUser) {
      throw new NotfoundException("User not found");
    }

    const { docs, docsCount, totalPages, currentPage, limit } =
      await this.followRepository.paginate({
        filter: {
          followingId: targetUser._id,
          ...filter,
        },
        options: {
          populate: {
            path: "followerId",
            select: "firstName lastName image",
          },
        },
        limit: resultLimit,
      });

    const result = docs.map((doc) => doc.followerId);

    return {
      docsCount,
      totalPages,
      currentPage,
      limit,
      docs: result,
    };
  }

  async getUserFollowing({
    user,
    targetUserId,
    resultLimit = 10,
    filter = {},
  }: {
    user: HUser;
    targetUserId: idType;
    resultLimit?: number;
    filter?: mongoose._QueryFilter<IUser>;
  }): Promise<IPaginate<IUserPreview>> {
    const targetUser = await this.userRepository.findOne({
      filter: { _id: targetUserId, confirmEmail: { $exists: true } },
    });

    if (!targetUser) {
      throw new NotfoundException("User not found");
    }

    const { docs, currentPage, totalPages, limit, docsCount } =
      await this.followRepository.paginate({
        filter: {
          followerId: targetUser._id,
          ...filter,
        },
        options: {
          populate: {
            path: "followingId",
            select: "firstName lastName image",
          },
        },
        limit: resultLimit,
      });

    const result = docs.map((doc) => doc.followingId);

    return {
      docsCount,
      totalPages,
      currentPage,
      limit,
      docs: result,
    };
  }

  async getUserSearchResult({
    user,
    search_query,
  }: {
    user: HUser;
    search_query: string;
  }): Promise<IPaginate<IUserPreview>> {
    const s_query = search_query.toLowerCase().trim();

    const { docs, currentPage, totalPages, limit, docsCount } =
      await this.userRepository.paginate({
        filter: {
          $or: [
            { firstName: { $regex: s_query, $options: "i" } },
            { lastName: { $regex: s_query, $options: "i" } },
          ],
        },
        limit: 10,
      });

    const result = docs.map((doc) => {
      return {
        _id: doc._id,
        username: doc.username,
        image: doc.image,
      };
    });

    return {
      currentPage,
      totalPages,
      limit,
      docsCount,
      docs: result,
    };
  }

  async getFollowSuggestions({ user }: { user: HUser }) {
    const { docs: userFollowingList } = await this.getUserFollowing({
      user,
      targetUserId: user._id,
      resultLimit: 5,
    });

    const excludedUsers = [
      ...userFollowingList.map((item) => item._id),
      user._id,
    ];

    console.log({ IamFollowing: userFollowingList });

    const suggestions = await Promise.all(
      userFollowingList.map(async (follow) => {
        const { docs } = await this.getUserFollowing({
          user,
          targetUserId: follow._id,
          resultLimit: 5,
          filter: {
            followingId: { $nin: excludedUsers },
          },
        });
        return docs;
      }),
    );

    const allSuggestions = suggestions.flat();

    const entries = allSuggestions.map((suggestion): [string, IUserPreview] => [
      suggestion._id.toString(),
      suggestion,
    ]);

    const uniqueSuggestions = new Map(entries);

    const result = [...uniqueSuggestions.values()];

    return result;
  }

  async getFollowRequests({
    user,
  }: {
    user: HUser;
    resultLimit?: number;
    filter?: mongoose._QueryFilter<IUser>;
  }): Promise<IPaginate<IUserPreview>> {
    const { docs, docsCount, totalPages, currentPage, limit } =
      await this.followRequestRepository.paginate({
        filter: {
          receiverId: user._id,
          status: FollowRequestStatusEnum.PENDING,
        },
        options: {
          populate: {
            path: "senderId",
            select: "firstName lastName image",
          },
          sort: { createdAt: -1 },
        },
      });

    const result = docs.map((doc) => {
      return {
        _id: doc._id,
        sender: doc.senderId,
        status: doc.status,
      };
    });

    return {
      docsCount,
      totalPages,
      currentPage,
      limit,
      docs: result,
    };
  }

  async processFollowRequests({
    user,
    requestId,
    status,
  }: {
    user: HUser;
    requestId: idType;
    status: ProcessFollowRequestStatusEnum;
  }) {
    const request = await this.followRequestRepository.findOne({
      filter: {
        _id: requestId,
        receiverId: user._id,
      },
    });

    if (!request) {
      throw new NotfoundException("Request not found");
    }

    if (request.status > FollowRequestStatusEnum.PENDING) {
      throw new BadRequestException("Request already processed");
    }

    (request.status as unknown as ProcessFollowRequestStatusEnum) = status;
    await request.save();

    if (request.status === FollowRequestStatusEnum.REJECTED) {
      return "Follow request rejected";
    }

    const requestSender = await this.userRepository.findById({
      id: request.senderId,
    });
    await this.createFollow({
      user: requestSender as HUser,
      targetUser: user,
    });

    return "Follow request accepted";
  }

  async cancelFollowRequest({
    user,
    requestId,
  }: {
    user: HUser;
    requestId: idType;
  }): Promise<string> {
    const { deletedCount } = await this.followRequestRepository.deleteOne({
      filter: {
        _id: requestId,
        senderId: user._id,
        status: FollowRequestStatusEnum.PENDING,
      },
    });

    if (deletedCount === 0) {
      throw new NotfoundException("Request not found");
    }

    return "Follow request cancelled";
  }

  async changeAccountPrivacy({
    user,
    accountPrivacy,
  }: {
    user: HUser;
    accountPrivacy: AccountPrivacyEnum;
  }): Promise<string> {
    if (user.accountPrivacy === accountPrivacy) {
      throw new BadRequestException(
        `Your account is already set to ${AccountPrivacyEnum[accountPrivacy].toLocaleLowerCase()}`,
      );
    }

    user.accountPrivacy = accountPrivacy;
    await user.save();
    return `Your account privacy has been changed to ${AccountPrivacyEnum[accountPrivacy].toLocaleLowerCase()}`;
  }

  async sendFriendRequest(
    { receiverId, note }: SendFriendRequestDto,
    user: HUser,
  ): Promise<IFriendRequest> {
    if (receiverId.toString() === user._id.toString()) {
      throw new BadRequestException(
        "You cannot send friend request to yourself",
      );
    }

    const receiver = await this.userRepository.findOne({
      filter: {
        _id: receiverId,
      },
    });

    if (!receiver) {
      throw new NotfoundException("Invalid receiver account");
    }

    const duplicatedRequest = await this.friendRequestRepository.findOne({
      filter: {
        $or: [{ sender: user._id }, { receiver: receiverId }],
      },
    });

    if (duplicatedRequest) {
      throw new ConflictException("Request already exist");
    }

    const request = await this.friendRequestRepository.createOne({
      data: {
        sender: user._id,
        receiver: receiver._id,
        note,
      },
    });

    const populatedRequest = await request.populate([
      { path: "sender", select: "firstName lastName image" },
      { path: "receiver", select: "firstName lastName image" },
    ]);

    return populatedRequest.toJSON();
  }

  async acceptFriendRequest(
    { friendRequestId }: AcceptFriendRequestDto,
    user: HUser,
  ): Promise<IFriendRequest> {
    const request = await this.friendRequestRepository.findOneAndUpdate({
      filter: {
        _id: friendRequestId,
        receiver: user._id,
        status: FriendRequestStatusEnum.PENDING,
      },
      update: {
        status: FriendRequestStatusEnum.ACCEPTED,
      },
    });

    if (!request) {
      throw new NotfoundException("Invalid friend request ID");
    }

    await Promise.all([
      this.userRepository.updateOne({
        filter: {
          _id: request.sender,
        },
        update: {
          $addToSet: { friends: request.receiver },
        },
      }),
      this.userRepository.updateOne({
        filter: {
          _id: request.receiver,
        },
        update: {
          $addToSet: { friends: request.sender },
        },
      }),
    ]);

    const populatedRequest = await request.populate([
      { path: "sender", select: "firstName lastName image" },
      { path: "receiver", select: "firstName lastName image" },
    ]);

    return populatedRequest.toJSON();
  }

  async cancelFriendRequest(
    { friendRequestId }: AcceptFriendRequestDto,
    user: HUser,
  ): Promise<IFriendRequest> {
    const request = await this.friendRequestRepository.findOneAndDelete({
      filter: {
        _id: friendRequestId,
        $or: [{ receiver: user._id }, { sender: user._id }],
        status: FriendRequestStatusEnum.PENDING,
      },
    });

    if (!request) {
      throw new NotfoundException("Invalid friend request ID");
    }

    const populatedRequest = await request.populate([
      { path: "sender", select: "firstName lastName image" },
      { path: "receiver", select: "firstName lastName image" },
    ]);

    return populatedRequest.toJSON();
  }

  // IMPLEMENT UNFRIEND AND BLOCK
}

export default new UserService();
