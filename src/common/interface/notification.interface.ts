import { NotificationStatusEnum, NotificationTypeEnum } from "../enum";
import { idType } from "../types";

export interface INotification {
  _id: idType;
  createdAt?: Date;
  readAt: Date;
  sender: idType;
  receiver: idType;
  type: NotificationTypeEnum;
  status: NotificationStatusEnum;
}
