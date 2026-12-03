const { ZodError } = require('zod');

/**
 * Custom application error class
 */
class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * 404 Not Found middleware
 */
const notFound = (req, res, next) => {
  const error = new AppError(`Not Found - ${req.originalUrl}`, 404, 'NOT_FOUND');
  next(error);
};

/**
 * Centralized error handling middleware
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'Internal Server Error';
  let details = err.details || null;

  // Handle Zod validation errors
  if (err instanceof ZodError || err.name === 'ZodError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = (err.errors || []).map((e) => ({
      path: e.path.join('.'),
      message: e.message
    }));
  }
  // Handle Mongoose validation errors
  else if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'DB_VALIDATION_ERROR';
    message = 'Database validation failed';
    details = Object.keys(err.errors || {}).map((key) => ({
      field: key,
      message: err.errors[key].message
    }));
  }
  // Handle Mongoose invalid ObjectId / CastError
  else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid value for ${err.path}: ${err.value}`;
    details = null;
  }
  // Handle Mongoose duplicate key error
  else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_KEY';
    message = 'Duplicate key error';
    details = err.keyValue || null;
  }
  // Handle custom AppError
  else if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  }
  // Handle unknown/unexpected errors
  else {
    if (process.env.NODE_ENV !== 'production' && !details) {
      details = err.stack;
    }
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      code,
      details
    }
  });
};

module.exports = {
  AppError,
  notFound,
  errorHandler
};
