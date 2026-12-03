import { STATUS_CODES } from "./constants.js";

export class BaseError extends Error {
  status = 500;
  constructor(message, options) {
    super(message, options);
    this.status = options.status;
  }
}

const makeError = (status) =>
  function (message, options = {}) {
    return new BaseError(message, { ...options, status });
  };

export const NotFoundError = makeError(STATUS_CODES.NOT_FOUND);
export const BadRequestError = makeError(STATUS_CODES.BAD_REQUEST);
export const UnAuthourizedError = makeError(STATUS_CODES.UNAUTHOURIZED);
export const ForbiddenError = makeError(STATUS_CODES.FORBIDDEN);
export const RateLimitReachedError = makeError(
  STATUS_CODES.RATE_LIMIT_EXCEEDED,
);
export const ConflictError = makeError(STATUS_CODES.CONFLICT);
export const UnProcessableEntityError = makeError(
  STATUS_CODES.UNPROCESSABLE_ENTITY,
);
