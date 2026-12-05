import { NextFunction, Request, Response, Router } from "express";
import {
  authentication,
  fileUploadMiddleware,
  responseFormatter,
  validation,
} from "../../middleware";
import { fileValidation, localFileUpload } from "../../common/utils";
import { IPaginate, IPost, IResponse } from "../../common/interface";
import postService from "./post.service";
import * as validators from "./post.validation";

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
  validation(validators.createPost),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IPost>> => {
      const data = await postService.create(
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
  "/",
  authentication(),
  validation(validators.list),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IPaginate<IPost>>> => {
      const data = await postService.list(req.user, req.validated.query);
      return {
        data,
      };
    },
  ),
);

router.get(
  "/:postId",
  authentication(),
  validation(validators.getPostById),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IPost>> => {
      const data = await postService.getPostById({
        user: req.user,
        postId: req.validated.params.postId,
      });
      return {
        data,
      };
    },
  ),
);

router.patch(
  "/:postId",
  authentication(),
  fileUploadMiddleware({
    isFileRequired: false,
    multerMiddleware: localFileUpload({ maxFileSizeMB: 20, files: 3 }).array(
      "attachments",
    ),
    validation: fileValidation.image,
  }),
  validation(validators.updatePost),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IPost>> => {
      const data = await postService.update(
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

router.patch(
  "/:postId/react",
  authentication(),
  validation(validators.react),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<any>> => {
      const data = await postService.react(
        req.user,
        req.validated.params,
        req.validated.body,
      );
      return {
        data,
      };
    },
  ),
);

router.delete(
  "/:postId",
  authentication(),
  validation(validators.getPostById),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse> => {
      const message = await postService.delete(
        req.user,
        req.validated.params.postId,
      );
      return {
        message,
      };
    },
  ),
);

export default router;
