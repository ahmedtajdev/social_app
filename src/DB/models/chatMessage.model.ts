import mongoose, { HydratedDocument, Schema } from "mongoose";
import {
  IChatMessage,
  IReaction,
  IReactionCounts,
} from "../../common/interface";
import { ChatMessageStatusEnum, ReactionEnum } from "../../common/enum";

const reactionCountsSchema = new mongoose.Schema<IReactionCounts>({
  ANGRY: { type: Number, default: 0 },
  CARE: { type: Number, default: 0 },
  HAHA: { type: Number, default: 0 },
  LIKE: { type: Number, default: 0 },
  LOVE: { type: Number, default: 0 },
  SAD: { type: Number, default: 0 },
  WOW: { type: Number, default: 0 },
});

const reactionSchema = new mongoose.Schema<IReaction>({
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  reaction: { type: Number, enum: ReactionEnum, default: ReactionEnum.LIKE },
});

const chatMessageSchema = new mongoose.Schema<IChatMessage>(
  {
    mentions: [{ type: Schema.Types.ObjectId, ref: "User" }],
    attachments: [String],
    content: {
      min: 2,
      max: 50000,
      type: String,
      required: function (this) {
        return !this.attachments.length;
      },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    messageId: {
      type: Schema.Types.ObjectId,
      ref: "ChatMessage",
      default: null,
    },
    chatId: { type: Schema.Types.ObjectId, ref: "Chat", required: true },
    reactionsCount: { type: Number, default: 0 },
    reactionCounts: reactionCountsSchema,
    reactions: [reactionSchema],
    seenBy: [
      {
        at: { type: Date, required: true },
        by: { type: Schema.Types.ObjectId, ref: "User", required: true },
      },
    ],
    status: {
      type: Number,
      enum: ChatMessageStatusEnum,
      default: ChatMessageStatusEnum.ACTIVE,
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

chatMessageSchema.virtual("replies", {
  localField: "_id",
  foreignField: "messageId",
  ref: "ChatMessage",
});

chatMessageSchema.pre(["findOne", "find", "countDocuments"], function () {
  const query = this.getFilter();

  if (query.paranoid !== false) {
    this.setQuery({ ...query, status: { $ne: ChatMessageStatusEnum.DELETED } });
  }
});

chatMessageSchema.pre(
  ["updateOne", "updateMany", "findOneAndUpdate"],
  function () {
    const query = this.getFilter();
    const update = this.getUpdate() as mongoose.UpdateQuery<HChatMessage>;

    if (update.status) {
      if (update.status === ChatMessageStatusEnum.DELETED) {
        this.setQuery({
          ...query,
          status: { $ne: ChatMessageStatusEnum.DELETED },
        });
      } else if (update.status === ChatMessageStatusEnum.ACTIVE) {
        this.setQuery({
          ...query,
          status: { $ne: ChatMessageStatusEnum.ACTIVE },
        });
      }
    }

    if (!update.status && query.paranoid !== false) {
      this.setQuery({
        ...query,
        status: { $ne: ChatMessageStatusEnum.DELETED },
      });
    }

    this.setUpdate({
      ...update,
      ...(update.status ? { changeStatusAt: new Date() } : {}),
    });
  },
);

chatMessageSchema.pre(
  ["deleteOne", "deleteMany", "findOneAndDelete"],
  function () {
    const query = this.getFilter();

    if (query.force !== true) {
      this.setQuery({
        ...query,
        status: { $eq: ChatMessageStatusEnum.DELETED },
      });
    }
  },
);

export const ChatMessageModel =
  mongoose.models.ChatMessage ||
  mongoose.model<IChatMessage>("ChatMessage", chatMessageSchema);

export type HChatMessage = HydratedDocument<IChatMessage>;
