import z, { ZodError } from "zod";
import jwt from "jsonwebtoken";
import { BaseError } from "../errors.js";
import { STATUS_CODES } from "../constants.js";

export default function errorMiddleware(err, req, res, next) {
  if (err instanceof BaseError)
    return res.status(err.status).json({ error: err.message });
  if (err instanceof ZodError) {
    const e = z.flattenError(err);
    const fields = Object.values(e.fieldErrors).map((m) => m[0]);
    return res.status(STATUS_CODES.BAD_REQUEST).json({
      error: [...e.formErrors, ...fields].join(", ") || "Invalid Input",
    });
  }
  if (
    err instanceof jwt.JsonWebTokenError ||
    err instanceof jwt.TokenExpiredError
  )
    return res
      .status(STATUS_CODES.UNAUTHOURIZED)
      .json({ error: "Invalid or expired token" });
  if (err?.type === "entity.parse.failed")
    return res
      .status(STATUS_CODES.BAD_REQUEST)
      .json({ error: "Invalid JSON Body" });
  console.error(err);
  return res
    .status(STATUS_CODES.SERVER_ERROR)
    .json({ error: "An Unexpected error occurred, please try again later" });
}
