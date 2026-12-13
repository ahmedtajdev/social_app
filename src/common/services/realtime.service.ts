import cacheService, { CacheService } from "./cache.service";
import { idType } from "../types";

type UserIdType = idType | string;

export class RealtimeService {
  private cacheService: CacheService;
  constructor() {
    this.cacheService = cacheService;
  }

  key({ userId }: { userId: UserIdType }) {
    return `user:Socket:${userId.toString()}`;
  }

  async addSocket({
    userId,
    socket,
  }: {
    userId: UserIdType;
    socket: string;
  }): Promise<number> {
    return await this.cacheService.sAdd({
      key: this.key({ userId }),
      value: socket,
    });
  }

  async removeSocket({
    userId,
    socket,
  }: {
    userId: UserIdType;
    socket: string;
  }): Promise<number> {
    return await this.cacheService.sRem({
      key: this.key({ userId }),
      value: socket,
    });
  }

  async getSockets({ userId }: { userId: UserIdType }): Promise<string[]> {
    return await this.cacheService.sMembers({ key: this.key({ userId }) });
  }

  async hasSockets({ userId }: { userId: UserIdType }): Promise<number> {
    return await this.cacheService.sCard({ key: this.key({ userId }) });
  }

  async removeSocketUser({ userId }: { userId: UserIdType }): Promise<number> {
    return await this.cacheService.del({ keys: this.key({ userId }) });
  }
}

export default new RealtimeService();
