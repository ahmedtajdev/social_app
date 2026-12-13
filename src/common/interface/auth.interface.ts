import { Socket } from "socket.io";
import { HUser } from "../../DB/models";
import { JwtPayloadType } from "../services";

export interface IAuth {
  user: HUser;
  payload: JwtPayloadType;
}

export interface IAuthSocket extends Socket {
  data: IAuth;
}
