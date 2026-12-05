import { App, cert, initializeApp } from "firebase-admin";
import { getMessaging } from "firebase-admin/messaging";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import cacheService, { CacheService } from "./cache.service";
import { idType } from "../types";
import {
  NotificationBodyEnum,
  NotificationTitleEnum,
  NotificationTypeEnum,
} from "../enum";

type UserIdType = idType | string;

export class PushNotificationService {
  private cacheService: CacheService;
  private client: App;
  constructor() {
    this.cacheService = cacheService;
    this.client = initializeApp({
      credential: cert(
        JSON.parse(
          readFileSync(
            resolve(
              "./src/config/ahmed-social-app-firebase-adminsdk-fbsvc-8d8b60afdb.json",
            ),
          ) as unknown as string,
        ),
      ),
    });
  }

  key({ userId }: { userId: UserIdType }) {
    return `user:FCM:${userId.toString()}`;
  }

  async addFCM({
    userId,
    FCM,
  }: {
    userId: UserIdType;
    FCM: string;
  }): Promise<number> {
    return await this.cacheService.sAdd({
      key: this.key({ userId }),
      value: FCM,
    });
  }

  async removeFCM({
    userId,
    FCM,
  }: {
    userId: UserIdType;
    FCM: string;
  }): Promise<number> {
    return await this.cacheService.sRem({
      key: this.key({ userId }),
      value: FCM,
    });
  }

  async getFCMs({ userId }: { userId: UserIdType }): Promise<string[]> {
    return await this.cacheService.sMembers({ key: this.key({ userId }) });
  }

  async hasFCMs({ userId }: { userId: UserIdType }): Promise<number> {
    return await this.cacheService.sCard({ key: this.key({ userId }) });
  }

  async removeFCMUser({ userId }: { userId: UserIdType }): Promise<number> {
    return await this.cacheService.del({ keys: this.key({ userId }) });
  }

  async notification({
    notificationType,
  }: {
    notificationType: NotificationTypeEnum;
  }) {
    switch (notificationType) {
      case NotificationTypeEnum.POST_REACTION:
        return {
          title: NotificationTitleEnum.POST_REACTION,
          body: NotificationBodyEnum.POST_REACTION,
        };

      case NotificationTypeEnum.POST_COMMENT:
        return {
          title: NotificationTitleEnum.POST_COMMENT,
          body: NotificationBodyEnum.POST_COMMENT,
        };

      case NotificationTypeEnum.POST_SHARE:
        return {
          title: NotificationTitleEnum.POST_SHARE,
          body: NotificationBodyEnum.POST_SHARE,
        };

      case NotificationTypeEnum.POST_MENTION:
        return {
          title: NotificationTitleEnum.POST_MENTION,
          body: NotificationBodyEnum.POST_MENTION,
        };

      case NotificationTypeEnum.COMMENT_REACTION:
        return {
          title: NotificationTitleEnum.COMMENT_REACTION,
          body: NotificationBodyEnum.COMMENT_REACTION,
        };

      case NotificationTypeEnum.COMMENT_REPLY:
        return {
          title: NotificationTitleEnum.COMMENT_REPLY,
          body: NotificationBodyEnum.COMMENT_REPLY,
        };

      case NotificationTypeEnum.MENTION:
        return {
          title: NotificationTitleEnum.MENTION,
          body: NotificationBodyEnum.MENTION,
        };

      case NotificationTypeEnum.FRIEND_REQUEST_RECEIVED:
        return {
          title: NotificationTitleEnum.FRIEND_REQUEST_RECEIVED,
          body: NotificationBodyEnum.FRIEND_REQUEST_RECEIVED,
        };

      case NotificationTypeEnum.FRIEND_REQUEST_ACCEPTED:
        return {
          title: NotificationTitleEnum.FRIEND_REQUEST_ACCEPTED,
          body: NotificationBodyEnum.FRIEND_REQUEST_ACCEPTED,
        };

      case NotificationTypeEnum.NEW_FOLLOWER:
        return {
          title: NotificationTitleEnum.NEW_FOLLOWER,
          body: NotificationBodyEnum.NEW_FOLLOWER,
        };

      case NotificationTypeEnum.DIRECT_MESSAGE:
        return {
          title: NotificationTitleEnum.DIRECT_MESSAGE,
          body: NotificationBodyEnum.DIRECT_MESSAGE,
        };

      case NotificationTypeEnum.SECURITY_ALERT:
        return {
          title: NotificationTitleEnum.SECURITY_ALERT,
          body: NotificationBodyEnum.SECURITY_ALERT,
        };

      case NotificationTypeEnum.SYSTEM_ANNOUNCEMENT:
        return {
          title: NotificationTitleEnum.SYSTEM_ANNOUNCEMENT,
          body: NotificationBodyEnum.SYSTEM_ANNOUNCEMENT,
        };

      default:
        throw new Error(
          `Notification type ${notificationType} is not supported`,
        );
    }
  }

  async sendNotification({
    token,
    notificationType,
  }: {
    token: string | idType;
    notificationType: NotificationTypeEnum;
  }) {
    return await getMessaging(this.client).send({
      token: typeof token === "string" ? token : token.toString(),
      notification: await this.notification({ notificationType }),
    });
  }

  async sendNotifications({
    tokens,
    notificationType,
  }: {
    tokens: string[] | idType[];
    notificationType: NotificationTypeEnum;
  }) {
    await Promise.allSettled(
      tokens.map((token) =>
        this.sendNotification({
          token: typeof token === "string" ? token : token.toString(),
          notificationType,
        }),
      ),
    );
  }
}

export default new PushNotificationService();
