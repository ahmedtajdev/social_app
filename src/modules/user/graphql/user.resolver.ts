import { IUser } from "../../../common/interface";
import { GQLAuhtentication } from "../../../middleware";
import userService, { UserService } from "../user.service";

// Resolver in GraphQL is like Controller in HTTP

export class UserResolver {
  private userService: UserService;
  constructor() {
    this.userService = userService;
  }

  sayHi(parent: unknown, args: { name: string }, ctx: any): string {
    // handle authentication and authorization
    // use Service
    return `Hi ${args.name}`;
  }

  async profile(
    parent: unknown,
    args: { name: string },
    ctx: any,
  ): Promise<IUser> {
    const { user } = await GQLAuhtentication({ req: ctx.req });

    await user.populate([{ path: "friends" }]);

    return user.toJSON();
  }
}

export default new UserResolver();
