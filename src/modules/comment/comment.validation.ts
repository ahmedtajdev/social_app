import z from "zod";
import { LanguageEnum, ReactionEnum } from "../../common/enum";
import { generalValidationFields } from "../../common/utils";

export const createComment = (lang: LanguageEnum = LanguageEnum.EN) =>
  z
    .object({
      body: z.strictObject({
        postId: generalValidationFields.id(lang),
        mentions: z
          .array(generalValidationFields.id(lang))
          .min(1)
          .max(5)
          .optional(),
        content: z.string().min(5).max(50000).optional(),
      }),
      files: z.array(generalValidationFields.file(lang)).optional(),
    })
    .superRefine((data, ctx) => {
      if (!data.body.content?.trim() && !data.files?.length) {
        ctx.addIssue({
          code: "custom",
          path: ["content"],
          message:
            lang === LanguageEnum.EN
              ? "Either text or attachments must be provided"
              : "يجب تقديم نص أو مرفقات",
        });
      }

      if (data.body.mentions?.length) {
        data.body.mentions = [...new Set(data.body.mentions)];
      }
    });

export const replyComment = (lang: LanguageEnum = LanguageEnum.EN) =>
  z
    .object({
      body: z.strictObject({
        postId: generalValidationFields.id(lang),
        commentId: generalValidationFields.id(lang),
        mentions: z
          .array(generalValidationFields.id(lang))
          .min(1)
          .max(5)
          .optional(),
        content: z.string().min(5).max(50000).optional(),
      }),
      files: z.array(generalValidationFields.file(lang)).optional(),
    })
    .superRefine((data, ctx) => {
      if (!data.body.content?.trim() && !data.files?.length) {
        ctx.addIssue({
          code: "custom",
          path: ["content"],
          message:
            lang === LanguageEnum.EN
              ? "Either text or attachments must be provided"
              : "يجب تقديم نص أو مرفقات",
        });
      }

      if (data.body.mentions?.length) {
        data.body.mentions = [...new Set(data.body.mentions)];
      }
    });

export const updateComment = (lang: LanguageEnum = LanguageEnum.EN) =>
  z
    .object({
      params: z.strictObject({
        postId: generalValidationFields.id(lang),
        commentId: generalValidationFields.id(lang),
      }),
      body: z.strictObject({
        removeAttachments: z.array(z.string()).optional(),
        removeMentions: z
          .array(generalValidationFields.id(lang))
          .min(1)
          .optional(),
        mentions: z
          .array(generalValidationFields.id(lang))
          .min(1)
          .max(5)
          .optional(),
        content: z.string().min(5).max(50000).optional(),
      }),

      files: z.array(generalValidationFields.file(lang)).optional(),
    })
    .superRefine((data, ctx) => {
      if (data.body.mentions?.length) {
        data.body.mentions = [...new Set(data.body.mentions)];
      }

      if (data.body.removeMentions?.length) {
        data.body.removeMentions = [...new Set(data.body.removeMentions)];
      }

      if (data.body.removeAttachments?.length) {
        data.body.removeAttachments = [...new Set(data.body.removeAttachments)];
      }
    });

export const react = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.object({
    params: z.strictObject({
      commentId: generalValidationFields.id(lang),
    }),
    body: z.strictObject({
      reaction: z.enum(ReactionEnum),
    }),
  });

export const list = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.object({
    query: z.strictObject({
      page: z.coerce.number().min(1).default(1),
      limit: z.coerce.number().min(1).default(50),
    }),
    params: z.strictObject({
      postId: generalValidationFields.id(lang),
    }),
  });

export const deleteComment = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.object({
    params: z.strictObject({
      postId: generalValidationFields.id(lang),
      commentId: generalValidationFields.id(lang),
    }),
  });

export const listCommentReplies = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.object({
    query: z.strictObject({
      page: z.coerce.number().min(1).default(1),
      limit: z.coerce.number().min(1).default(50),
    }),
    params: z.strictObject({
      postId: generalValidationFields.id(lang),
      commentId: generalValidationFields.id(lang),
    }),
  });

export const getCommentById = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.object({
    params: z.strictObject({
      commentId: generalValidationFields.id(lang),
    }),
  });
