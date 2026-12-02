import { BadRequestError } from "../errors.js";

export const validate = (schema = {}) => {
  return (req, res, next) => {
    if (schema.body) {
      if (!req.body) throw new BadRequestError("No request body found");
      req.body = schema.body.parse(req.body);
    }

    if (schema.params) {
      if (!req.params) throw new BadRequestError("No request params found");
      req.params = schema.params.parse(req.params);
    }

    next();
  };
};
