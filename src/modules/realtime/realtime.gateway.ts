import { Server, Socket } from "socket.io";
import { Server as httpServerType } from "node:http";
import {
  realtimeService,
  RealtimeService,
  tokenService,
  TokenService,
} from "../../common/services";
import { UnauthorizedException } from "../../common/exception";
import { IAuthSocket } from "../../common/interface";
import { userGateway, UserGateway } from "../user";
import { chatGateway, ChatGateway } from "../chat";

export class RealtimeGateway {
  private io!: Server;
  private readonly tokenService: TokenService;
  public readonly realtimeService: RealtimeService;
  private readonly userGateway: UserGateway;
  private readonly chatGateway: ChatGateway;
  constructor() {
    this.tokenService = tokenService;
    this.realtimeService = realtimeService;
    this.userGateway = userGateway;
    this.chatGateway = chatGateway;
  }

  getIo() {
    return this.io;
  }

  authentication = async (socket: Socket, next: Function) => {
    try {
      const token: string =
        socket.handshake.auth.authorization ??
        socket.handshake.headers.authorization;

      if (!token) {
        throw new UnauthorizedException();
      }

      socket.data = await this.tokenService.decodeToken({
        token,
      });

      await this.realtimeService.addSocket({
        userId: socket.data.user._id,
        socket: socket.id,
      });
      next();
    } catch (error) {
      next(error);
    }
  };

  disconnect = async (socket: IAuthSocket) => {
    await this.realtimeService.removeSocket({
      userId: socket.data.user._id,
      socket: socket.id,
    });
    const connectedSockets =
      (await this.realtimeService.getSockets({
        userId: socket.data.user._id,
      })) || [];

    if (!connectedSockets.length) {
      this.io.emit("offline", {
        userId: socket.data.user._id,
      });
    }
  };

  initializeIo(httpServer: httpServerType) {
    this.io = new Server(httpServer, { cors: { origin: "*" } });

    this.io.of("/").use(this.authentication);

    this.io.of("/").on("connection", async (socket: IAuthSocket) => {
      this.userGateway.registerEvents({ socket, io: this.io });
      socket.on("disconnect", async () => {
        await this.disconnect(socket);
      });
      this.chatGateway.registerEvents({ socket, io: this.io });
    });
  }
}

export default new RealtimeGateway();
