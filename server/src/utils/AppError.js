// A custom error that carries an HTTP status code.
// Usage in controllers: throw new AppError('Ticket not found', 404);
class AppError extends Error {
    constructor(message, statusCode) {
      super(message);
      this.statusCode = statusCode;
    }
  }
  
  module.exports = AppError;