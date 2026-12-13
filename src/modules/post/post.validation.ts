import z from "zod";
import { LanguageEnum, PostPrivacyEnum, ReactionEnum } from "../../common/enum";
import { generalValidationFields } from "../../common/utils";

export const createPost = (lang: LanguageEnum = LanguageEnum.EN) =>
  z
    .object({
      body: z.strictObject({
        mentions: z
          .array(generalValidationFields.id(lang))
          .min(1)
          .max(5)
          .optional(),
        allowShare: z
          .stringbool({ truthy: ["true"], falsy: ["false"] })
          .default(true),
        content: z.string().min(5).max(50000).optional(),
        privacy: z.coerce
          .number()
          .pipe(
            z.union([
              z.literal(PostPrivacyEnum.PUBLIC),
              z.literal(PostPrivacyEnum.FRIENDS),
              z.literal(PostPrivacyEnum.ONLY_ME),
            ]),
          )
          .default(PostPrivacyEnum.PUBLIC),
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

export const updatePost = (lang: LanguageEnum = LanguageEnum.EN) =>
  z
    .object({
      params: z.strictObject({
        postId: generalValidationFields.id(lang),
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
        allowShare: z
          .stringbool({ truthy: ["true"], falsy: ["false"] })
          .optional(),
        content: z.string().min(5).max(50000).optional(),
        privacy: z.coerce
          .number()
          .pipe(
            z.union([
              z.literal(PostPrivacyEnum.PUBLIC),
              z.literal(PostPrivacyEnum.FRIENDS),
              z.literal(PostPrivacyEnum.ONLY_ME),
            ]),
          )
          .optional(),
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
      postId: generalValidationFields.id(lang),
    }),
    body: z.strictObject({
      reaction: z.enum(ReactionEnum),
    }),
  });

export const reactOnPost = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.strictObject({
    postId: generalValidationFields.id(lang),
    reaction: z.enum(ReactionEnum),
  });

export const getPost = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.strictObject({
    postId: generalValidationFields.id(lang),
  });

export const list = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.object({
    query: z.strictObject({
      page: z.coerce.number().min(1).default(1),
      limit: z.coerce.number().min(1).default(50),
      search: z.string().optional(),
    }),
  });

export const getPostById = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.object({
    params: z.strictObject({
      postId: generalValidationFields.id(lang),
    }),
  });
