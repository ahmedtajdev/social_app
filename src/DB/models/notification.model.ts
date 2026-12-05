import mongoose, { HydratedDocument, Schema } from "mongoose";
import { INotification } from "../../common/interface/notification.interface";
import { JWT_ISSUER } from "../../config";
import {
  NotificationStatusEnum,
  NotificationTypeEnum,
} from "../../common/enum";

const notificationSchema = new mongoose.Schema<INotification>(
  {
    sender: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: JWT_ISSUER,
    },
    receiver: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    readAt: { type: Date, default: null },
    type: {
      type: Number,
      enum: NotificationTypeEnum,
      required: true,
    },
    status: {
      type: Number,
      enum: NotificationStatusEnum,
      default: NotificationStatusEnum.ACTIVE,
    },
  },

  {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
    strict: true,
    strictQuery: true,
    id: false,
  },
);

notificationSchema.pre(["findOne", "find", "countDocuments"], function () {
  const query = this.getFilter();

  if (query.paranoid !== false) {
    this.setQuery({
      ...query,
      status: { $ne: NotificationStatusEnum.DELETED },
    });
  }
});

notificationSchema.pre(
  ["updateOne", "updateMany", "findOneAndUpdate"],
  function () {
    const query = this.getFilter();
    const update = this.getUpdate() as mongoose.UpdateQuery<HNotification>;

    if (update.status) {
      if (update.status === NotificationStatusEnum.DELETED) {
        this.setQuery({
          ...query,
          status: { $ne: NotificationStatusEnum.DELETED },
        });
      } else if (update.status === NotificationStatusEnum.ACTIVE) {
        this.setQuery({
          ...query,
          status: { $ne: NotificationStatusEnum.ACTIVE },
        });
      }
    }

    if (!update.status && query.paranoid !== false) {
      this.setQuery({
        ...query,
        status: { $ne: NotificationStatusEnum.DELETED },
      });
    }

    this.setUpdate({
      ...update,
      ...(update.status ? { changeStatusAt: new Date() } : {}),
    });
  },
);

notificationSchema.pre(
  ["deleteOne", "deleteMany", "findOneAndDelete"],
  function () {
    const query = this.getFilter();

    if (query.force !== true) {
      this.setQuery({
        ...query,
        status: { $eq: NotificationStatusEnum.DELETED },
      });
    }
  },
);

export const NotificationModel =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", notificationSchema);

export type HNotification = HydratedDocument<INotification>;
