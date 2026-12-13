import { Server } from "socket.io";
import { IAuthSocket } from "../../../common/interface";
import chatService, { ChatService } from "../chat.service";
import {
  pushNotificationService,
  PushNotificationService,
  realtimeService,
  RealtimeService,
} from "../../../common/services";
import { SocketValidation } from "../../../middleware";
import { sendMessage } from "../chat.validation";

export class ChatEvent {
  private readonly chatService: ChatService;
  private readonly realtimeService: RealtimeService;
  private readonly pushNotificationService: PushNotificationService;
  constructor() {
    this.chatService = chatService;
    this.realtimeService = realtimeService;
    this.pushNotificationService = pushNotificationService;
  }

  sendMessage = async ({
    content,
    sendTo,
    socket,
    io,
  }: {
    content: string;
    sendTo: string;
    socket: IAuthSocket;
    io: Server;
  }) => {
    try {
      const { content: validatedContent, sendTo: validatedSendTo } =
        SocketValidation<{ content: string; sendTo: string }>(
          sendMessage,
          { content, sendTo },
          socket,
        );
      await this.chatService.sendMessage({
        content: validatedContent,
        sendTo: validatedSendTo,
        user: socket.data.user,
      });

      const senderSocketIds =
        (await this.realtimeService.getSockets({
          userId: socket.data.user._id,
        })) ?? [];
      const receiverSocketIds =
        (await this.realtimeService.getSockets({
          userId: sendTo,
        })) ?? [];

      if (senderSocketIds.length) {
        io.to(senderSocketIds).emit("successMessage", { content, sendTo });
      }

      if (receiverSocketIds.length) {
        socket.to(receiverSocketIds).emit("newMessage", {
          content,
          from: socket.data.user,
        });
      } else {
        // await this.pushNotificationService.sendNotifications({});
      }
    } catch (error) {
      console.log({ error });

      socket.emit("custom_error", error);
    }
  };

  sendGroupMessage = async ({
    content,
    groupId,
    socket,
    io,
  }: {
    content: string;
    groupId: string;
    socket: IAuthSocket;
    io: Server;
  }) => {
    try {
      await this.chatService.sendGroupMessage({
        content,
        groupId,
        user: socket.data.user,
      });
      io.to(groupId).emit("newMessage", {
        content,
        from: socket.data.user,
        groupId,
      });
    } catch (error) {
      socket.emit("custom_error", error);
    }
  };

  join_room = async ({
    roomId,
    socket,
    io,
  }: {
    roomId: string;
    socket: IAuthSocket;
    io: Server;
  }) => {
    try {
      await this.chatService.join_room({ user: socket.data.user, roomId });
      socket.join(roomId);
      console.log("Join");
    } catch (error) {
      socket.emit("custom_error", error);
    }
  };
}

export default new ChatEvent();
