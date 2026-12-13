import { Server } from "socket.io";
import { IAuthSocket } from "../../../common/interface";
import userService, { UserService } from "../user.service";

export class UserEvent {
  private readonly userService: UserService;
  constructor() {
    this.userService = userService;
  }

  profile = async ({
    data,
    socket,
    io,
  }: {
    data: any;
    socket: IAuthSocket;
    io: Server;
  }) => {
    try {
      const profile = await this.userService.getProfile(socket.data.user);

      socket.emit("profile", profile);
    } catch (error) {
      socket.emit("custom_error", error);
    }
  };
}

export default new UserEvent();
