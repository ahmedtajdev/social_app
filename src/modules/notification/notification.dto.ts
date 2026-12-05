import z from "zod";
import { list, updateSeen } from "./notification.validation";

export type ListNotificationDto = z.infer<ReturnType<typeof list>>;
export type updateSeenDto = z.infer<ReturnType<typeof updateSeen>>;
