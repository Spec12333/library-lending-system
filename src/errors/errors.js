const {
  UniqueConstraintError,
  ValidationError: SequelizeValidationError,
} = require("sequelize");

class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
  }
}

class ValidationError extends AppError {
  constructor(message) {
    super(400, message);
  }
}

class NotFoundError extends AppError {
  constructor(message) {
    super(404, message);
  }
}

class ConflictError extends AppError {
  constructor(message) {
    super(409, message);
  }
}

function notFoundHandler(req, res) {
  res
    .status(404)
    .json({
      success: false,
      error: `Route ${req.method} ${req.path} not found`,
    });
}

function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ success: false, error: err.message });
  }

  if (err instanceof UniqueConstraintError) {
    return res
      .status(409)
      .json({ success: false, error: "Resource already exists" });
  }

  if (err instanceof SequelizeValidationError) {
    const message = err.errors.map((e) => e.message).join(", ");
    return res.status(400).json({ success: false, error: message });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, error: "Invalid JSON body" });
  }

  console.error(err);
  return res
    .status(500)
    .json({ success: false, error: "Internal server error" });
}

module.exports = {
  AppError,
  ValidationError,
  NotFoundError,
  ConflictError,
  notFoundHandler,
  errorHandler,
};
