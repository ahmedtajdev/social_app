import { ChatMessageModel } from "../../DB/models";
import { IChatMessage } from "../interface";
import { DatabaseRepository } from "./base.repository";

export class ChatMessageRepository extends DatabaseRepository<IChatMessage> {
  constructor() {
    super(ChatMessageModel);
  }
}

export default new ChatMessageRepository();
