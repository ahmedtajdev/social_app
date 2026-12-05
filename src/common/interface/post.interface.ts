import { PostPrivacyEnum, PostStatusEnum, ReactionEnum } from "../enum";
import { idType } from "../types";
import { IUser } from "./user.interface";

export interface IReactionCounts {
  LIKE: number;
  LOVE: number;
  CARE: number;
  HAHA: number;
  WOW: number;
  SAD: number;
  ANGRY: number;
}

export interface IPost {
  _id: idType;
  folderId: number;
  createdBy: idType | IUser;
  sharedBy: idType[] | IUser[];
  allowShare: boolean;
  content: string;
  attachments: string[];
  mentions?: idType[] | IUser[];
  reactionsCount: number;
  reactionCounts: IReactionCounts;
  createdAt?: Date;
  updatedAt?: Date;
  privacy: PostPrivacyEnum;
  status: PostStatusEnum;
}
