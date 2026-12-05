import { NextFunction, Request, Response, Router } from "express";
import {
  authentication,
  fileUploadMiddleware,
  responseFormatter,
  validation,
} from "../../middleware";
import { fileValidation, localFileUpload } from "../../common/utils";
import { IComment, IPaginate, IResponse } from "../../common/interface";
import commentService, { IListComments } from "./comment.service";
import * as validators from "./comment.validation";

const router = Router({ strict: true, caseSensitive: true });

router.post(
  "/",
  authentication(),
  fileUploadMiddleware({
    isFileRequired: false,
    multerMiddleware: localFileUpload({ maxFileSizeMB: 20, files: 3 }).array(
      "attachments",
    ),
    validation: fileValidation.image,
  }),
  validation(validators.createComment),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IComment>> => {
      const data = await commentService.create(
        req.validated.body,
        {},
        req.user,
        req.validated.files,
      );
      return {
        data,
      };
    },
  ),
);

router.post(
  "/reply",
  authentication(),
  fileUploadMiddleware({
    isFileRequired: false,
    multerMiddleware: localFileUpload({ maxFileSizeMB: 20, files: 3 }).array(
      "attachments",
    ),
    validation: fileValidation.image,
  }),
  validation(validators.replyComment),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IComment>> => {
      const data = await commentService.reply(
        req.validated.body,
        req.user,
        req.validated.files,
      );
      return {
        data,
      };
    },
  ),
);

router.get(
  "/:postId",
  authentication(),
  validation(validators.list),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IListComments>> => {
      const data = await commentService.list(
        req.user,
        req.validated.params,
        req.validated.query,
      );
      return {
        data,
      };
    },
  ),
);

router.get(
  "/:postId/comments/:commentId/replies",
  authentication(),
  validation(validators.listCommentReplies),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IPaginate<IComment>>> => {
      const data = await commentService.listCommentReplies(
        req.user,
        req.validated.params,
        req.validated.query,
      );
      return {
        data,
      };
    },
  ),
);

router.patch(
  "/:postId/comments/:commentId",
  authentication(),
  fileUploadMiddleware({
    isFileRequired: false,
    multerMiddleware: localFileUpload({ maxFileSizeMB: 20, files: 3 }).array(
      "attachments",
    ),
    validation: fileValidation.image,
  }),
  validation(validators.updateComment),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IComment>> => {
      const data = await commentService.update(
        req.validated.params,
        req.validated.body,
        req.user,
        req.validated.files,
      );
      return {
        data,
      };
    },
  ),
);

router.delete(
  "/:postId/comments/:commentId",
  authentication(),
  validation(validators.deleteComment),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse> => {
      const data = await commentService.delete(req.user, req.validated.params);
      return {
        data,
      };
    },
  ),
);
export default router;
