import z from "zod";
import { createChatGroup, getOVMChat, getOVOChat } from "./chat.validation";

export type getOVOChatDto = z.infer<ReturnType<typeof getOVOChat>>;
export type getOVMChatDto = z.infer<ReturnType<typeof getOVMChat>>;
export type createChatGroupDto = z.infer<ReturnType<typeof createChatGroup>>;
