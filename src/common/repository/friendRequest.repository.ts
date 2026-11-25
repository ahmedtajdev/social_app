import { FriendRequestModel } from "../../DB/models";
import { IFriendRequest } from "../interface";
import { DatabaseRepository } from "./base.repository";

export class FriendRequestRepository extends DatabaseRepository<IFriendRequest> {
  constructor() {
    super(FriendRequestModel);
  }
}

export default new FriendRequestRepository();
