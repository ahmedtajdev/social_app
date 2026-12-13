import {
  GraphQLBoolean,
  GraphQLEnumType,
  GraphQLID,
  GraphQLInt,
  GraphQLList,
  GraphQLNonNull,
  GraphQLObjectType,
  GraphQLString,
} from "graphql";
import {
  AccountPrivacyEnum,
  AccountStatusEnum,
  GenderEnum,
  ProviderEnum,
  RoleEnum,
} from "../../../common/enum";

export const sayHiResponseType = new GraphQLObjectType({
  name: "SayHiResponse",
  fields: {
    name: { type: GraphQLString },
  },
});

export const GQLAccountStatusEnum = new GraphQLEnumType({
  name: "GQLUserAccountStatusEnum",
  values: {
    ACTIVE: { value: AccountStatusEnum.ACTIVE },
    ARCIVE: { value: AccountStatusEnum.ARCIVE },
  },
});

export const GQLProviderEnum = new GraphQLEnumType({
  name: "GQLProviderEnum",
  values: {
    GOOGLE: { value: ProviderEnum.GOOGLE },
    SYSTEM: { value: ProviderEnum.SYSTEM },
  },
});

export const GQLRoleEnum = new GraphQLEnumType({
  name: "GQLRoleEnum",
  values: {
    ADMIN: { value: RoleEnum.ADMIN },
    USER: { value: RoleEnum.USER },
  },
});

export const GQLGenderEnum = new GraphQLEnumType({
  name: "GQLGenderEnum",
  values: {
    MALE: { value: GenderEnum.MALE },
    FEMALE: { value: GenderEnum.FEMALE },
  },
});

export const GQLAccountPrivacyEnum = new GraphQLEnumType({
  name: "GQLAccountPrivacyEnum",
  values: {
    PUBLIC: { value: AccountPrivacyEnum.PUBLIC },
    PRIVATE: { value: AccountPrivacyEnum.PRIVATE },
  },
});

export const userType: GraphQLObjectType = new GraphQLObjectType({
  name: "OneUserType",
  fields: () => ({
    _id: { type: new GraphQLNonNull(GraphQLID) },
    firstName: { type: new GraphQLNonNull(GraphQLString) },
    lastName: { type: new GraphQLNonNull(GraphQLString) },
    username: { type: GraphQLString },
    email: { type: new GraphQLNonNull(GraphQLString) },
    password: { type: GraphQLString },
    phone: { type: GraphQLString },
    DOB: { type: GraphQLString },
    image: { type: GraphQLString },
    changeCredentialsTime: { type: GraphQLString },
    createdAt: { type: GraphQLString },
    updatedAt: { type: GraphQLString },
    isTwoStepVerificationEnabled: {
      type: new GraphQLNonNull(GraphQLBoolean),
    },
    followersCount: { type: new GraphQLNonNull(GraphQLInt) },
    followingCount: { type: new GraphQLNonNull(GraphQLInt) },
    confirmEmail: { type: GraphQLString },
    coverImages: { type: new GraphQLList(GraphQLString) },
    changeStatusAt: { type: GraphQLString },
    status: { type: new GraphQLNonNull(GQLAccountStatusEnum) },
    provider: { type: new GraphQLNonNull(GQLProviderEnum) },
    role: { type: new GraphQLNonNull(GQLRoleEnum) },
    gender: { type: new GraphQLNonNull(GQLGenderEnum) },
    accountPrivacy: { type: new GraphQLNonNull(GQLAccountPrivacyEnum) },
    friends: { type: new GraphQLList(userType) },
  }),
});
