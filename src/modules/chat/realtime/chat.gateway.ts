import { Server } from "socket.io";
import { IAuthSocket } from "../../../common/interface";
import chatEvent, { ChatEvent } from "./chat.event";

export class ChatGateway {
  private readonly chatEvent: ChatEvent;
  constructor() {
    this.chatEvent = chatEvent;
  }

  registerEvents = ({ socket, io }: { socket: IAuthSocket; io: Server }) => {
    socket.on(
      "sendMessage",
      async ({ content, sendTo }) =>
        await this.chatEvent.sendMessage({ content, sendTo, socket, io }),
    );
    socket.on(
      "join_room",
      async ({ roomId }) =>
        await this.chatEvent.join_room({ roomId, socket, io }),
    );
    socket.on(
      "sendGroupMessage",
      async ({ content, groupId }) =>
        await this.chatEvent.sendGroupMessage({ content, groupId, socket, io }),
    );
  };
}

export default new ChatGateway();
