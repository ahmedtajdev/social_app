import mongoose, { HydratedDocument, Schema } from "mongoose";
import { IPost, IReactionCounts } from "../../common/interface";
import { PostPrivacyEnum, PostStatusEnum } from "../../common/enum";

const reactionCountsSchema = new mongoose.Schema<IReactionCounts>({
  ANGRY: { type: Number, default: 0 },
  CARE: { type: Number, default: 0 },
  HAHA: { type: Number, default: 0 },
  LIKE: { type: Number, default: 0 },
  LOVE: { type: Number, default: 0 },
  SAD: { type: Number, default: 0 },
  WOW: { type: Number, default: 0 },
});

const postSchema = new mongoose.Schema<IPost>(
  {
    folderId: { type: Number, required: true },
    sharedBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
    mentions: [{ type: Schema.Types.ObjectId, ref: "User" }],
    allowShare: Boolean,
    attachments: [String],
    content: {
      type: String,
      min: 5,
      max: 500000,
      required: function (this) {
        return !this.attachments.length;
      },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reactionsCount: { type: Number, default: 0 },
    reactionCounts: reactionCountsSchema,
    privacy: {
      type: Number,
      enum: PostPrivacyEnum,
      default: PostPrivacyEnum.PUBLIC,
    },
    status: {
      type: Number,
      enum: PostStatusEnum,
      default: PostStatusEnum.ACTIVE,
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

postSchema.virtual("comments", {
  localField: "_id",
  foreignField: "postId",
  ref: "Comment",
  justOne: true,
});

postSchema.pre(["findOne", "find", "countDocuments"], function () {
  const query = this.getFilter();

  if (query.paranoid !== false) {
    this.setQuery({ ...query, status: { $ne: PostStatusEnum.DELETED } });
  }
});

postSchema.pre(["updateOne", "updateMany", "findOneAndUpdate"], function () {
  const query = this.getFilter();
  const update = this.getUpdate() as mongoose.UpdateQuery<HPost>;

  if (update.status) {
    if (update.status === PostStatusEnum.DELETED) {
      this.setQuery({
        ...query,
        status: { $ne: PostStatusEnum.DELETED },
      });
    } else if (update.status === PostStatusEnum.ACTIVE) {
      this.setQuery({
        ...query,
        status: { $ne: PostStatusEnum.ACTIVE },
      });
    }
  }

  if (!update.status && query.paranoid !== false) {
    this.setQuery({
      ...query,
      status: { $ne: PostStatusEnum.DELETED },
    });
  }

  this.setUpdate({
    ...update,
    ...(update.status ? { changeStatusAt: new Date() } : {}),
  });
});

postSchema.pre(["deleteOne", "deleteMany", "findOneAndDelete"], function () {
  const query = this.getFilter();

  if (query.force !== true) {
    this.setQuery({
      ...query,
      status: { $eq: PostStatusEnum.DELETED },
    });
  }
});

export const PostModel =
  mongoose.models.Post || mongoose.model<IPost>("Post", postSchema);

export type HPost = HydratedDocument<IPost>;
