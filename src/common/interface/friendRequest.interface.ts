import { FriendRequestStatusEnum } from "../enum";
import { idType } from "../types";

export interface IFriendRequest {
  _id: idType;
  createdAt?: Date;
  updatedAt?: Date;
  sender: idType;
  receiver: idType;
  note?: string;
  status: FriendRequestStatusEnum;
}
