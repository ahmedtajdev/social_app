import mongoose, { HydratedDocument, Schema } from "mongoose";
import { IComment, IReactionCounts } from "../../common/interface";
import { CommentStatusEnum } from "../../common/enum";

const reactionCountsSchema = new mongoose.Schema<IReactionCounts>({
  ANGRY: { type: Number, default: 0 },
  CARE: { type: Number, default: 0 },
  HAHA: { type: Number, default: 0 },
  LIKE: { type: Number, default: 0 },
  LOVE: { type: Number, default: 0 },
  SAD: { type: Number, default: 0 },
  WOW: { type: Number, default: 0 },
});

const commentSchema = new mongoose.Schema<IComment>(
  {
    folderId: { type: Number, required: true },
    mentions: [{ type: Schema.Types.ObjectId, ref: "User" }],
    attachments: [String],
    content: {
      min: 5,
      max: 50000,
      type: String,
      required: function (this) {
        return !this.attachments.length;
      },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    commentId: { type: Schema.Types.ObjectId, ref: "Comment", default: null },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    reactionsCount: { type: Number, default: 0 },
    reactionCounts: reactionCountsSchema,
    status: {
      type: Number,
      enum: CommentStatusEnum,
      default: CommentStatusEnum.ACTIVE,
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

commentSchema.virtual("replies", {
  localField: "_id",
  foreignField: "commentId",
  ref: "Comment",
  justOne: true,
});

commentSchema.pre(["findOne", "find", "countDocuments"], function () {
  const query = this.getFilter();

  if (query.paranoid !== false) {
    this.setQuery({ ...query, status: { $ne: CommentStatusEnum.DELETED } });
  }
});

commentSchema.pre(["updateOne", "updateMany", "findOneAndUpdate"], function () {
  const query = this.getFilter();
  const update = this.getUpdate() as mongoose.UpdateQuery<HComment>;

  if (update.status) {
    if (update.status === CommentStatusEnum.DELETED) {
      this.setQuery({
        ...query,
        status: { $ne: CommentStatusEnum.DELETED },
      });
    } else if (update.status === CommentStatusEnum.ACTIVE) {
      this.setQuery({
        ...query,
        status: { $ne: CommentStatusEnum.ACTIVE },
      });
    }
  }

  if (!update.status && query.paranoid !== false) {
    this.setQuery({
      ...query,
      status: { $ne: CommentStatusEnum.DELETED },
    });
  }

  this.setUpdate({
    ...update,
    ...(update.status ? { changeStatusAt: new Date() } : {}),
  });
});

commentSchema.pre(["deleteOne", "deleteMany", "findOneAndDelete"], function () {
  const query = this.getFilter();

  if (query.force !== true) {
    this.setQuery({
      ...query,
      status: { $eq: CommentStatusEnum.DELETED },
    });
  }
});

export const CommentModel =
  mongoose.models.Comment || mongoose.model<IComment>("Comment", commentSchema);

export type HComment = HydratedDocument<IComment>;
