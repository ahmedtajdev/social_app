import { NextFunction, Request, RequestHandler, Response } from "express";
import { LanguageEnum } from "../common/enum";
import { BadRequestException, toGQLError } from "../common/exception";
import { ZodType } from "zod";
import { IAuthSocket } from "../common/interface";

type ValidationSchemaType = (lang?: LanguageEnum) => ZodType;

export const validation = (schema: ValidationSchemaType): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const lang = Number(req.headers["accept-language"] ?? LanguageEnum.EN);
    const validationResult = schema(lang).safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
      files: req.files,
      file: req.file,
    });

    validationResult.error && console.log(validationResult.error);

    if (!validationResult.success) {
      throw new BadRequestException(
        validationResult.error.message,
        validationResult.error.cause,
      );
    }

    req.validated = validationResult.data;
    next();
  };
};

export const GQLValidation = async <ArgsType>(
  schema: ValidationSchemaType,
  args: ArgsType,
  ctx: any,
): Promise<ArgsType> => {
  const lang = Number(ctx.req.headers["accept-language"]) || LanguageEnum.EN;

  const validationResult = schema(lang).safeParse(args);

  if (!validationResult.success) {
    throw toGQLError(
      new BadRequestException(
        "validation error",
        validationResult.error.issues,
      ),
    );
  }

  return validationResult.data as ArgsType;
};

export const SocketValidation = <ArgsType>(
  schema: ValidationSchemaType,
  args: ArgsType,
  socket: IAuthSocket,
) => {
  const lang =
    Number(socket.handshake.headers["accept-language"]) || LanguageEnum.EN;

  const validationResult = schema(lang).safeParse(args);

  if (!validationResult.success) {
    throw new BadRequestException(
      "validation error",
      validationResult.error.issues,
    );
  }

  return validationResult.data as ArgsType;
};
