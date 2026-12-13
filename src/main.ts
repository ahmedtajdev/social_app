import express from "express";
import {
  authentiactionController,
  chatController,
  commentController,
  notificationController,
  postController,
  userController,
} from "./modules";
import { globalErrorHandling } from "./middleware";
import { LIMIT, PORT } from "./config";
import { bootstrapDB } from "./DB/connection.db";
import { generateLimiter } from "./common/utils";
import helmet from "helmet";
import cors from "cors";
import { promisify } from "node:util";
import { pipeline } from "node:stream";
import { cloudService, pushNotificationService } from "./common/services";
import { GenderEnum, NotificationTypeEnum } from "./common/enum";
import {
  GraphQLBoolean,
  GraphQLEnumType,
  GraphQLInt,
  GraphQLNonNull,
  GraphQLObjectType,
  GraphQLSchema,
  GraphQLString,
} from "graphql";
import { createHandler } from "graphql-http/lib/use/express";
import { schema } from "./modules/graphql";

const s3ResponsePipe = promisify(pipeline);

const app: express.Application = express();

bootstrapDB(app, PORT);

const limiter = generateLimiter({
  limit: LIMIT,
});

app.set("trust proxy", true);
app.use(helmet(), cors(), express.json()); //limiter
app.use("/assets", express.static("./assets"));
app.get(
  "/uploads/pre-signed/*path",
  async (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const path = req.params.path as string[];
    const Key = path.join("/");
    const { download = "false", filename = path.pop() as string } =
      req.query as {
        download?: "true" | "false";
        filename?: string;
      };
    const url = await cloudService.createPresignedFetchAssetLink({
      Key,
      download,
      filename,
    });

    return res.status(200).json({ message: "Done", url });
  },
);
app.get(
  "/uploads/*path",
  async (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const path = req.params.path as string[];
    const Key = path.join("/");
    const { download = "false", filename = path.pop() } = req.query as {
      download?: "true" | "false";
      filename?: string;
    };
    const { Body } = await cloudService.getAsset({ Key });
    res.set("Cross-Origin-Resource-Policy", "cross-origin");
    if (download === "true") {
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`,
      );
    }
    return await s3ResponsePipe(Body as NodeJS.ReadableStream, res);
  },
);

app.all(
  "/graphql",
  createHandler({
    schema: schema,
    context: (req) => ({ req }),
  }),
);

app.all(
  "/",
  async (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ): Promise<express.Response> => {
    return res.status(200).json({ message: "Done" });
  },
);

app.post(
  "/send-notification",
  async (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ): Promise<any> => {
    const token = req.body.token;

    await pushNotificationService.sendNotification({
      token,
      notificationType: NotificationTypeEnum.SYSTEM_ANNOUNCEMENT,
    });
    console.log({ token });

    return res.status(200).json({ message: "Done" });
  },
);

app.use("/auth", authentiactionController);
app.use("/comment", commentController);
app.use("/post", postController);
app.use("/user", userController);
app.use("/notification", notificationController);
app.use("/chat", chatController);

app.all("{/*dummy}", (req, res) =>
  res.status(404).json({ message: "Invalid application routing" }),
);

app.use(globalErrorHandling);
