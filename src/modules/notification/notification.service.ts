import { AnyKeys } from "mongoose";
import { INotification, IPaginate } from "../../common/interface";
import {
  notificationRepository,
  NotificationRepository,
  userRepository,
  UserRepository,
} from "../../common/repository";
import { HNotification, HUser } from "../../DB/models";
import { ListNotificationDto, updateSeenDto } from "./notification.dto";
import { idType } from "../../common/types";
import {
  NotificationStatusEnum,
  NotificationTypeEnum,
} from "../../common/enum";
import { BadRequestException, NotfoundException } from "../../common/exception";

export interface IListNotificationResponse {
  notifications: IPaginate<INotification>;
  unReadCount: number;
}

export class NotificationService {
  private readonly notificationRepository: NotificationRepository;
  private readonly userRepository: UserRepository;
  constructor() {
    this.notificationRepository = notificationRepository;
    this.userRepository = userRepository;
  }

  async create({
    user,
    receiverId,
    type,
  }: {
    user: HUser;
    receiverId: string;
    type: NotificationTypeEnum;
  }): Promise<INotification> {
    // if (user._id.toString() === receiverId.toString()) {
    //   throw new BadRequestException("Sender and receiver cannot be the same");
    // }

    const receiver = await this.userRepository.findOne({
      filter: {
        _id: receiverId,
      },
    });

    if (!receiver) {
      throw new NotfoundException("Invalid receiverId");
    }

    const notification = await this.notificationRepository.createOne({
      data: {
        sender: user._id,
        receiver: receiver._id,
        type,
      },
    });

    return notification.toJSON();
  }

  async list(
    user: HUser,
    { limit, page }: ListNotificationDto["query"],
  ): Promise<{ notifications: IPaginate<INotification>; unReadCount: number }> {
    const unReadCount = await this.notificationRepository.countDocuments({
      filter: {
        receiver: user._id,
        readAt: null,
      },
    });
    const notifications = await this.notificationRepository.paginate({
      filter: {
        receiver: user._id,
      },
      page,
      limit,
      options: {
        populate: [{ path: "sender", select: "firstName lastName image" }],
      },
    });

    return { notifications, unReadCount };
  }

  async seen(
    user: HUser,
    { notificationId }: updateSeenDto["params"],
  ): Promise<INotification> {
    const notification = await this.notificationRepository.findOneAndUpdate({
      filter: {
        _id: notificationId,
        receiver: user._id,
      },
      update: {
        readAt: new Date(),
      },
      options: {
        populate: [{ path: "sender", select: "firstName lastName image" }],
      },
    });

    if (!notification) {
      throw new NotfoundException("Invalid notificationId");
    }

    return notification.toJSON();
  }

  async seenAll(user: HUser): Promise<string> {
    const { modifiedCount } = await this.notificationRepository.updateMany({
      filter: {
        receiver: user._id,
        readAt: null,
      },
      update: {
        readAt: new Date(),
      },
    });

    if (!modifiedCount) {
      throw new NotfoundException("No unread notifications found");
    }

    return "All notifications marked as read";
  }

  async delete(
    user: HUser,
    { notificationId }: updateSeenDto["params"],
  ): Promise<string> {
    const { modifiedCount } = await this.notificationRepository.updateOne({
      filter: {
        _id: notificationId,
        receiver: user._id,
      },
      update: {
        status: NotificationStatusEnum.DELETED,
      },
    });

    if (!modifiedCount) {
      throw new NotfoundException("Invalid notificationId");
    }

    return "Notification deleted successfully";
  }
}

export default new NotificationService();
