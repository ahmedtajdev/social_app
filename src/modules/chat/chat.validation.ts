import z from "zod";
import { LanguageEnum } from "../../common/enum";
import { generalValidationFields } from "../../common/utils";

export const sendMessage = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.strictObject({
    sendTo: generalValidationFields.id(lang),
    content: z.string().min(2).max(50000),
  });

export const getOVOChat = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.object({
    query: z.strictObject({
      page: z.coerce.number().min(1).default(1),
      limit: z.coerce.number().min(1).default(10),
      friendId: generalValidationFields.id(lang),
      search: z.string().optional(),
    }),
  });

export const getOVMChat = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.object({
    query: z.strictObject({
      page: z.coerce.number().min(1).default(1),
      limit: z.coerce.number().min(1).default(10),
      groupId: generalValidationFields.id(lang),
      search: z.string().optional(),
    }),
  });

export const createChatGroup = (lang: LanguageEnum = LanguageEnum.EN) =>
  z.object({
    body: z.strictObject({
      participants: z.array(generalValidationFields.id(lang)),
      groupName: z.string().min(3).max(20),
    }),
    file: generalValidationFields.file(lang).optional(),
  });
