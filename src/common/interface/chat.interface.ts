import { ChatTypeEnum, ChatMessageStatusEnum, ReactionEnum } from "../enum";
import { idType } from "../types";
import { IReactionCounts } from "./post.interface";
import { IUser } from "./user.interface";

export interface IReaction {
  createdBy: idType | IUser;
  reaction: ReactionEnum;
}

export interface IChat {
  _id: idType;
  participants: idType | IUser;
  createdBy: idType | IUser;
  type: ChatTypeEnum;
  groupName?: string;
  groupImage?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IChatMessage {
  _id: idType;

  chatId: idType | IChat;
  messageId: idType | IChatMessage;
  createdBy: idType | IUser;

  content: string;
  attachments: string[];
  mentions?: idType[] | IUser[];
  reactions: IReaction[];

  reactionsCount: number;
  reactionCounts: IReactionCounts;

  createdAt?: Date;
  updatedAt?: Date;

  seenBy?: { at: Date; by: idType | IUser }[];

  status: ChatMessageStatusEnum;
}
