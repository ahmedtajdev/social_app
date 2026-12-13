import { Server } from "socket.io";
import { IAuthSocket } from "../../../common/interface";
import userEvent, { UserEvent } from "./user.event";

export class UserGateway {
  private readonly userEvent: UserEvent;
  constructor() {
    this.userEvent = userEvent;
  }

  registerEvents = ({ socket, io }: { socket: IAuthSocket; io: Server }) => {
    socket.on(
      "profile",
      async (data) => await this.userEvent.profile({ data, socket, io }),
    );
  };
}

export default new UserGateway();
