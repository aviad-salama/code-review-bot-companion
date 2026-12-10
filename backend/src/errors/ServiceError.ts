/** Application error carrying an explicit HTTP status code for API responses. */
export class ServiceError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'ServiceError';
  }
}