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

  if (err?.code === "23502") {
    return res.status(400).json({
      error: "A required field cannot be null.",
    });
  }

  if (err?.code === "23505") {
    return res.status(409).json({
      error: "A record with the provided information already exists.",
    });
  }

  if (err?.code === "23503") {
    return res.status(400).json({
      error: "The referenced resource does not exist.",
    });
  }

  if (err?.code === "23514") {
    return res.status(400).json({
      error: "The provided data violates a database constraint.",
    });
  }

  if (err?.code === "22P02") {
    return res.status(400).json({
      error: "Invalid data format.",
    });
  }

  if (err?.code === "42703") {
    return res.status(500).json({
      error: `A database configuration error occurred. ${err?.message}`,
    });
  }

  if (err?.code === "42P01") {
    return res.status(500).json({
      error: `A database configuration error occurred. ${err?.message}`,
    });
  }

  if (err?.code === "40001") {
    return res.status(409).json({
      error: "Transaction serialization failure. Please retry the request.",
    });
  }

  if (err?.code === "40P01") {
    return res.status(409).json({
      error: "Transaction deadlock detected. Please retry the request.",
    });
  }
  if (err?.type === "entity.parse.failed")
    return res
      .status(STATUS_CODES.BAD_REQUEST)
      .json({ error: "Invalid JSON Body" });
  console.error(err);
  return res
    .status(STATUS_CODES.SERVER_ERROR)
    .json({ error: "An Unexpected error occurred, please try again later" });
}
