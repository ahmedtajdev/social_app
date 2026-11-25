import mongoose, { HydratedDocument, Schema } from "mongoose";
import { INotification } from "../../common/interface/notification.interface";
import { JWT_ISSUER } from "../../config";
import { NotificationTypeEnum } from "../../common/enum";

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

export const NotificationModel =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", notificationSchema);

export type HNotification = HydratedDocument<INotification>;
