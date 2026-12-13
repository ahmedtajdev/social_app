import { NextFunction, Request, Response, Router } from "express";
import {
  authentication,
  fileUploadMiddleware,
  responseFormatter,
  validation,
} from "../../middleware";
import { TokenTypeEnum } from "../../common/enum";
import {
  IChat,
  IChatMessage,
  IPaginate,
  IResponse,
} from "../../common/interface";
import chatService from "./chat.service";
import * as validators from "./chat.validation";
import { fileValidation, localFileUpload } from "../../common/utils";

const router = Router();

router.get(
  "/",
  authentication({ tokenType: TokenTypeEnum.ACCESS }),
  validation(validators.getOVOChat),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IPaginate<IChatMessage>>> => {
      const result = await chatService.getOVOChat(
        req.user,
        req.validated.query,
      );
      return {
        data: result,
      };
    },
  ),
);

router.get(
  "/group",
  authentication({ tokenType: TokenTypeEnum.ACCESS }),
  validation(validators.getOVMChat),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IPaginate<IChatMessage>>> => {
      const result = await chatService.getOVMChat(
        req.user,
        req.validated.query,
      );
      return {
        data: result,
      };
    },
  ),
);

router.post(
  "/group",
  authentication({ tokenType: TokenTypeEnum.ACCESS }),
  fileUploadMiddleware({
    isFileRequired: false,
    multerMiddleware: localFileUpload().single("attachment"),
    validation: fileValidation.image,
  }),
  validation(validators.createChatGroup),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IChat>> => {
      const data = await chatService.createChatGroup(
        req.user,
        req.validated.body,
        req.validated.file,
      );
      return {
        status: 201,
        data,
      };
    },
  ),
);

export default router;
