import mongoose, { HydratedDocument, Schema } from "mongoose";
import { IPost, IReaction } from "../../common/interface";
import { PostPrivacyEnum, ReactionEnum } from "../../common/enum";

const reactionSchema = new mongoose.Schema<IReaction>(
  {
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reaction: { type: Number, enum: ReactionEnum, default: ReactionEnum.LIKE },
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

const postSchema = new mongoose.Schema<IPost>(
  {
    folderId: { type: Number, required: true },
    sharedBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
    mentions: [{ type: Schema.Types.ObjectId, ref: "User" }],
    allowShare: Boolean,
    attachments: [String],
    content: {
      type: String,
      required: function (this) {
        return !this.attachments.length;
      },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    reactions: [reactionSchema],
    privacy: {
      type: Number,
      enum: PostPrivacyEnum,
      default: PostPrivacyEnum.PUBLIC,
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

export const PostModel =
  mongoose.models.Post || mongoose.model<IPost>("Post", postSchema);

export type HPost = HydratedDocument<IPost>;
