import { HttpException, HttpStatus, ValidationPipe as NestValidationPipe } from '@nestjs/common';

export class ValidationPipe extends NestValidationPipe {
  constructor() {
    super({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: (errors) => {
        const result = errors.map((error) => ({
          property: error.property,
          value: error.value,
          constraints: error.constraints,
        }));
        let message = '';
        result.forEach(error => {
          message += `${(error?.constraints ? Object.values(error.constraints).join(', ') : error.value)}`;
        });
        return new HttpException(`Validation failed: ${message}`, HttpStatus.BAD_REQUEST);
      },
    });
  }
}
