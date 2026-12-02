import jwt from "jsonwebtoken";

import { getAccountById } from "../services/accountService.js";
import { ForbiddenError, UnAuthourizedError } from "../errors.js";

export const auth = async (req, res, next) => {
  // extract token from authorization header
  const authHeader = req.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer "))
    throw new UnAuthourizedError("Authentication token is required");
  const token = authHeader.replace("Bearer ", "");

  // verify jwt token
  const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  if (!payload || !payload.id) throw new UnAuthourizedError("Invalid Token");
  //   retrieve wallet
  const wallet = await getAccountById({ id: payload.id });
  req.wallet = wallet;
  next();
};
