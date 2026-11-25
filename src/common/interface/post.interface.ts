import { PostPrivacyEnum, ReactionEnum } from "../enum";
import { idType } from "../types";
import { IUser } from "./user.interface";

export interface IReaction {
  createdBy: idType[] | IUser;
  reaction: ReactionEnum;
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
  reactions: IReaction[];
  createdAt?: Date;
  updatedAt?: Date;
  privacy: PostPrivacyEnum;
}
