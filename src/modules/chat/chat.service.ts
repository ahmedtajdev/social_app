import { ChatTypeEnum } from "../../common/enum";
import { ForbiddenException, NotfoundException } from "../../common/exception";
import { IChat, IChatMessage, IPaginate } from "../../common/interface";
import {
  chatMessageRepository,
  ChatMessageRepository,
  chatRepository,
  ChatRepository,
  userRepository,
  UserRepository,
} from "../../common/repository";
import {
  cacheService,
  CacheService,
  cloudService,
  CloudService,
} from "../../common/services";
import { FileType } from "../../common/types";
import { HUser } from "../../DB/models";
import { createChatGroupDto, getOVMChatDto, getOVOChatDto } from "./chat.dto";

export class ChatService {
  private readonly userRepository: UserRepository;
  private readonly chatRepository: ChatRepository;
  private readonly chatMessageRepository: ChatMessageRepository;
  private readonly cacheService: CacheService;
  private readonly cloudService: CloudService;
  constructor() {
    this.userRepository = userRepository;
    this.chatRepository = chatRepository;
    this.chatMessageRepository = chatMessageRepository;
    this.cacheService = cacheService;
    this.cloudService = cloudService;
  }

  async sendMessage({
    content,
    sendTo,
    user,
  }: {
    user: HUser;
    content: string;
    sendTo: string;
  }): Promise<IChatMessage> {
    const friend = await this.userRepository.findOne({
      filter: {
        _id: sendTo,
        friends: {
          $elemMatch: { $eq: user._id },
        },
      },
    });

    if (!friend) {
      throw new NotfoundException("Invalid friend");
    }

    let chat = await this.chatRepository.findOne({
      filter: {
        participants: { $all: [friend._id, user._id] },
        type: ChatTypeEnum.INDIVIDUAL,
      },
    });

    if (!chat) {
      chat = await this.chatRepository.createOne({
        data: {
          createdBy: user._id,
          participants: [user._id, friend._id],
          type: ChatTypeEnum.INDIVIDUAL,
        },
      });
    }

    const message = await this.chatMessageRepository.createOne({
      data: {
        chatId: chat._id,
        content,
        createdBy: user._id,
      },
    });

    return message.toJSON();
  }

  async sendGroupMessage({
    content,
    groupId,
    user,
  }: {
    user: HUser;
    content: string;
    groupId: string;
  }): Promise<IChatMessage> {
    console.log({ content, groupId });

    const chat = await this.chatRepository.findOne({
      filter: {
        _id: groupId,
        participants: { $elemMatch: { $eq: user._id } },
        type: ChatTypeEnum.GROUP,
      },
    });

    if (!chat) {
      throw new ForbiddenException("Invalid chat group");
    }

    const groupMessage = await this.chatMessageRepository.createOne({
      data: {
        chatId: chat._id,
        content,
        createdBy: user._id,
      },
    });

    return groupMessage.toJSON();
  }

  async getOVOChat(
    user: HUser,
    { page, limit, friendId, search }: getOVOChatDto["query"],
  ): Promise<IPaginate<IChatMessage>> {
    let chat = await this.chatRepository.findOne({
      filter: {
        participants: { $all: [friendId, user._id] },
        type: ChatTypeEnum.INDIVIDUAL,
      },
    });

    if (!chat) {
      throw new NotfoundException("Chat not found");
    }

    return await this.chatMessageRepository.paginate({
      filter: {
        chatId: chat._id,
      },
      options: {
        populate: [
          {
            path: "createdBy",
            select: "firstName lastName userName image",
          },
        ],
        sort: {
          createdAt: -1,
        },
      },
      page,
      limit,
    });
  }

  async getOVMChat(
    user: HUser,
    { page, limit, groupId, search }: getOVMChatDto["query"],
  ): Promise<IPaginate<IChatMessage>> {
    let chat = await this.chatRepository.findOne({
      filter: {
        _id: groupId,
        participants: { $elemMatch: { $eq: user._id } },
        type: ChatTypeEnum.GROUP,
      },
    });

    if (!chat) {
      throw new NotfoundException("Invalid chat group");
    }

    return await this.chatMessageRepository.paginate({
      filter: {
        chatId: chat._id,
      },
      options: {
        populate: [
          {
            path: "createdBy",
            select: "firstName lastName userName image",
          },
        ],
        sort: {
          createdAt: -1,
        },
      },
      page,
      limit,
    });
  }

  async createChatGroup(
    user: HUser,
    { groupName, participants }: createChatGroupDto["body"],
    file?: FileType,
  ): Promise<IChat> {
    const uniqueParticipants = [...new Set(participants)].filter(
      (id) => id !== user._id.toString(),
    );

    const existingParticipant = await this.userRepository.find({
      filter: {
        _id: { $in: uniqueParticipants },
        friends: { $elemMatch: { $eq: user._id } },
      },
    });

    if (existingParticipant.length !== uniqueParticipants.length) {
      throw new NotfoundException("Invalid participants");
    }

    const chatGroup = await this.chatRepository.createOne({
      data: {
        participants: [...uniqueParticipants, user._id],
        createdBy: user._id,
        type: ChatTypeEnum.GROUP,
        groupName,
        groupImage: file
          ? await this.cloudService.uploadAsset({ file })
          : undefined,
      },
    });

    return chatGroup.toJSON();
  }

  async join_room({ roomId, user }: { roomId: string; user: HUser }) {
    const chat = await this.chatRepository.findOne({
      filter: {
        _id: roomId,
        participants: { $elemMatch: { $eq: user._id } },
      },
    });

    if (!chat) {
      throw new ForbiddenException();
    }
  }
}

export default new ChatService();
