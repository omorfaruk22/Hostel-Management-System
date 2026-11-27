import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { Error as MongooseError } from 'mongoose';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let code = 'INTERNAL_ERROR';
    let details: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as string | { message?: string | string[]; error?: string; code?: string };
      if (typeof body === 'string') {
        message = body;
      } else {
        message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message || exception.message;
        details = Array.isArray(body?.message) ? body.message : undefined;
        code = body?.code || (body?.error ? String(body.error).toUpperCase().replace(/\s+/g, '_') : code);
      }
    } else if (exception && (exception as { code?: number | string }).code === 11000) {
      status = HttpStatus.CONFLICT;
      const keyValue = (exception as { keyValue?: Record<string, unknown> }).keyValue || {};
      message = `Duplicate value for: ${Object.keys(keyValue).join(', ') || 'unique field'}`;
      code = 'DUPLICATE_KEY';
      details = keyValue;
    } else if (exception instanceof MongooseError.CastError) {
      status = HttpStatus.BAD_REQUEST;
      message = `Invalid value for ${exception.path}`;
      code = 'INVALID_ID';
    } else if (exception instanceof MongooseError.ValidationError) {
      status = HttpStatus.BAD_REQUEST;
      message = Object.values(exception.errors || {}).map((e) => e.message).join(', ');
      code = 'VALIDATION_ERROR';
    } else if (exception instanceof Error) {
      message = process.env.NODE_ENV === 'production' ? 'Internal server error' : exception.message;
    }

    if (status >= 500) {
      this.logger.error(`${request.method} ${request.url} -> ${status}`, (exception as Error)?.stack);
    }

    response.status(status).json({
      success: false,
      error: { message, code, details, path: request.url, timestamp: new Date().toISOString() },
    });
  }
}
