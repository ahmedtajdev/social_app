import mongoose, { HydratedDocument, Schema } from "mongoose";
import { IChat, IReactionCounts } from "../../common/interface";
import { ChatStatusEnum, ChatTypeEnum } from "../../common/enum";

const reactionCountsSchema = new mongoose.Schema<IReactionCounts>({
  ANGRY: { type: Number, default: 0 },
  CARE: { type: Number, default: 0 },
  HAHA: { type: Number, default: 0 },
  LIKE: { type: Number, default: 0 },
  LOVE: { type: Number, default: 0 },
  SAD: { type: Number, default: 0 },
  WOW: { type: Number, default: 0 },
});

const chatSchema = new mongoose.Schema<IChat>(
  {
    type: {
      type: Number,
      enum: ChatTypeEnum,
      default: ChatTypeEnum.INDIVIDUAL,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    participants: [
      { type: Schema.Types.ObjectId, ref: "User", required: true },
    ],
    groupName: {
      type: String,
      required: function (this: IChat) {
        return this.type === ChatTypeEnum.GROUP;
      },
    },
    groupImage: { type: String },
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

chatSchema.virtual("messages", {
  localField: "_id",
  foreignField: "chatId",
  ref: "ChatMessage",
});

chatSchema.pre(["findOne", "find", "countDocuments"], function () {
  const query = this.getFilter();

  if (query.paranoid !== false) {
    this.setQuery({ ...query, status: { $ne: ChatStatusEnum.DELETED } });
  }
});

chatSchema.pre(["updateOne", "updateMany", "findOneAndUpdate"], function () {
  const query = this.getFilter();
  const update = this.getUpdate() as mongoose.UpdateQuery<HChat>;

  if (update.status) {
    if (update.status === ChatStatusEnum.DELETED) {
      this.setQuery({
        ...query,
        status: { $ne: ChatStatusEnum.DELETED },
      });
    } else if (update.status === ChatStatusEnum.ACTIVE) {
      this.setQuery({
        ...query,
        status: { $ne: ChatStatusEnum.ACTIVE },
      });
    }
  }

  if (!update.status && query.paranoid !== false) {
    this.setQuery({
      ...query,
      status: { $ne: ChatStatusEnum.DELETED },
    });
  }

  this.setUpdate({
    ...update,
    ...(update.status ? { changeStatusAt: new Date() } : {}),
  });
});

chatSchema.pre(["deleteOne", "deleteMany", "findOneAndDelete"], function () {
  const query = this.getFilter();

  if (query.force !== true) {
    this.setQuery({
      ...query,
      status: { $eq: ChatStatusEnum.DELETED },
    });
  }
});

export const ChatModel =
  mongoose.models.Chat || mongoose.model<IChat>("Chat", chatSchema);

export type HChat = HydratedDocument<IChat>;
