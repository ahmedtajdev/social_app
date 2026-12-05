import { CommentStatusEnum } from "../enum";
import { idType } from "../types";
import { IPost, IReactionCounts } from "./post.interface";
import { IUser } from "./user.interface";

export interface IComment {
  _id: idType;
  postId: idType | IPost;
  commentId?: idType | IComment;
  folderId: number;
  createdBy: idType | IUser;
  content: string;
  attachments: string[];
  mentions?: idType[] | IUser[];
  reactionsCount: number;
  reactionCounts: IReactionCounts;
  createdAt?: Date;
  updatedAt?: Date;
  status: CommentStatusEnum;
}
