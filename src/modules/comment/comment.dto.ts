import z from "zod";
import {
  createComment,
  list,
  listCommentReplies,
  react,
  replyComment,
  updateComment,
} from "./comment.validation";

export type CreateCommentDto = z.infer<ReturnType<typeof createComment>>;
export type ReplyCommentDto = z.infer<ReturnType<typeof replyComment>>;
export type UpdateCommentDto = z.infer<ReturnType<typeof updateComment>>;
export type ListDto = z.infer<ReturnType<typeof list>>;
export type listCommentRepliesDto = z.infer<
  ReturnType<typeof listCommentReplies>
>;
export type ReactDto = z.infer<ReturnType<typeof react>>;
