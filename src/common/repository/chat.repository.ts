import { ChatModel } from "../../DB/models";
import { IChat } from "../interface";
import { DatabaseRepository } from "./base.repository";

export class ChatRepository extends DatabaseRepository<IChat> {
  constructor() {
    super(ChatModel);
  }
}

export default new ChatRepository();
