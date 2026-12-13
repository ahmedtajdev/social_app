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
import { userType } from "../../user";
import {
  PostPrivacyEnum,
  PostStatusEnum,
  ReactionEnum,
} from "../../../common/enum";

const GQLPostPrivacyEnum = new GraphQLEnumType({
  name: "GQLPostPrivacyEnum",
  values: {
    PUBLIC: { value: PostPrivacyEnum.PUBLIC },
    FRIENDS: { value: PostPrivacyEnum.FRIENDS },
    ONLY_ME: { value: PostPrivacyEnum.ONLY_ME },
  },
});

const GQLPostStatusEnum = new GraphQLEnumType({
  name: "GQLPostStatusEnum",
  values: {
    ACTIVE: { value: PostStatusEnum.ACTIVE },
    DELETED: { value: PostStatusEnum.DELETED },
  },
});

export const GQLReactionEnum = new GraphQLEnumType({
  name: "GQLReactionEnum",
  values: {
    LIKE: { value: ReactionEnum.LIKE },
    LOVE: { value: ReactionEnum.LOVE },
    CARE: { value: ReactionEnum.CARE },
    HAHA: { value: ReactionEnum.HAHA },
    WOW: { value: ReactionEnum.WOW },
    SAD: { value: ReactionEnum.SAD },
    ANGRY: { value: ReactionEnum.ANGRY },
  },
});

export const GQLActionEnum = new GraphQLEnumType({
  name: "GQLActionEnum",
  values: {
    CREATED: { value: "CREATED" },
    UPDATED: { value: "UPDATED" },
    REMOVED: { value: "REMOVED" },
  },
});

const reactionCountsType = new GraphQLObjectType({
  name: "reactionCountsType",
  fields: {
    LIKE: { type: GraphQLInt },
    LOVE: { type: GraphQLInt },
    CARE: { type: GraphQLInt },
    HAHA: { type: GraphQLInt },
    WOW: { type: GraphQLInt },
    SAD: { type: GraphQLInt },
    ANGRY: { type: GraphQLInt },
  },
});

export const postType = new GraphQLObjectType({
  name: "OnePostResponse",
  fields: {
    _id: { type: new GraphQLNonNull(GraphQLID) },
    folderId: { type: new GraphQLNonNull(GraphQLInt) },
    createdBy: { type: new GraphQLNonNull(userType) },
    sharedBy: { type: new GraphQLList(userType) },
    allowShare: { type: new GraphQLNonNull(GraphQLBoolean) },
    content: { type: GraphQLString },
    attachments: { type: new GraphQLList(GraphQLString) },
    mentions: { type: new GraphQLList(userType) },
    reactionsCount: { type: GraphQLInt },
    reactionCounts: { type: new GraphQLNonNull(reactionCountsType) },
    createdAt: { type: GraphQLString },
    updatedAt: { type: GraphQLString },
    privacy: { type: new GraphQLNonNull(GQLPostPrivacyEnum) },
    status: { type: new GraphQLNonNull(GQLPostStatusEnum) },
  },
});

export const reactOnPostType = new GraphQLObjectType({
  name: "reactOnPostType",
  fields: {
    action: { type: new GraphQLNonNull(GQLActionEnum) },
    reaction: { type: GQLReactionEnum },
  },
});
