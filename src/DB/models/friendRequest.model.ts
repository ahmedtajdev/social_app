import mongoose, { HydratedDocument, Schema } from "mongoose";
import { IFriendRequest } from "../../common/interface";
import { FriendRequestStatusEnum } from "../../common/enum";

const friendRequestSchema = new mongoose.Schema<IFriendRequest>(
  {
    sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
    receiver: { type: Schema.Types.ObjectId, ref: "User", required: true },
    note: { type: String, minLength: 5, maxLength: 5000 },
    status: {
      type: Number,
      enum: FriendRequestStatusEnum,
      default: FriendRequestStatusEnum.PENDING,
    },
  },
  {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
    strict: true,
    strictQuery: true,
    autoIndex: true,
    id: false,
  },
);

export const FriendRequestModel =
  mongoose.models.FriendRequest ||
  mongoose.model<IFriendRequest>("FriendRequest", friendRequestSchema);

export type HFriendRequest = HydratedDocument<IFriendRequest>;
