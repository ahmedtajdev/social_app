import { NextFunction, Request, Response, Router } from "express";
import {
  authentication,
  responseFormatter,
  validation,
} from "../../middleware";
import { INotification, IResponse } from "../../common/interface";
import * as validators from "./notification.validation";
import notificationService, {
  IListNotificationResponse,
} from "./notification.service";

const router = Router();

router.get(
  "/",
  authentication(),
  validation(validators.list),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<IListNotificationResponse>> => {
      const data = await notificationService.list(
        req.user,
        req.validated.query,
      );
      return {
        data,
      };
    },
  ),
);

router.patch(
  "/seenAll",
  authentication(),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse> => {
      const message = await notificationService.seenAll(req.user);
      return {
        message,
      };
    },
  ),
);

router.patch(
  "/:notificationId",
  authentication(),
  validation(validators.updateSeen),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse<INotification>> => {
      const data = await notificationService.seen(
        req.user,
        req.validated.params,
      );
      return {
        data,
      };
    },
  ),
);

router.delete(
  "/:notificationId",
  authentication(),
  validation(validators.updateSeen),
  responseFormatter(
    async (
      req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<IResponse> => {
      const message = await notificationService.delete(
        req.user,
        req.validated.params,
      );
      return {
        message,
      };
    },
  ),
);

export default router;
