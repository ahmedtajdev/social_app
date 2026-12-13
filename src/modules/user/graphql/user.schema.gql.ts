import { sayHiResponseType, userType } from "./user.types.gql";
import { sayHiArgs } from "./user.args.gql";
import userResolver, { UserResolver } from "./user.resolver";

export class UserGQLSchema {
  private readonly userResolver: UserResolver;
  constructor() {
    this.userResolver = userResolver;
  }

  registerQuery() {
    return {
      sayHi: {
        type: sayHiResponseType,
        args: sayHiArgs,
        resolve: this.userResolver.sayHi,
      },
      profile: {
        type: userType,
        resolve: this.userResolver.profile,
      },
    };
  }

  registerMutation() {
    return {
      welcome: {
        type: sayHiResponseType,
        args: sayHiArgs,
        resolve: userResolver.sayHi,
      },
    };
  }
}

export default new UserGQLSchema();
