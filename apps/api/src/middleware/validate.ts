import type { Request, Response, NextFunction } from "express";
import type { ZodSchema } from "zod";
import { AppError } from "../utils/errors";

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const flattened = parsed.error.flatten();
      const fieldMessages = Object.entries(flattened.fieldErrors)
        .flatMap(([field, msgs]) =>
          Array.isArray(msgs) ? msgs.map((m) => `${field}: ${m}`) : []
        );
      const allMessages = [...fieldMessages, ...flattened.formErrors];
      const message = allMessages.length > 0 ? allMessages.join(" • ") : "Validation failed";

      return next(
        new AppError(message, 400, "VALIDATION_ERROR", {
          ...flattened.fieldErrors,
          ...(flattened.formErrors.length > 0 ? { _form: flattened.formErrors } : {}),
        })
      );
    }
    req.body = parsed.data;
    next();
  };
}
