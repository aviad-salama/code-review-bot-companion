import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';

const MAX_UPLOAD_FILE_BYTES = 10 * 1024 * 1024;
const MAX_UPLOAD_FILES = 300;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_FILE_BYTES,
    files: MAX_UPLOAD_FILES,
  },
});

/**
 * Handles multipart codebase uploads in memory and converts Multer errors
 * into clean 400 JSON responses instead of unhandled 500 errors.
 */
export function uploadCodebaseFiles(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const handler = upload.array('files', MAX_UPLOAD_FILES);

  handler(req, res, (err: unknown) => {
    if (err) {
      let message = 'File upload failed.';
      if (err instanceof multer.MulterError) {
        message = `Upload error (${err.code}): ${err.message}`;
      } else if (err instanceof Error) {
        message = err.message;
      }
      res.status(400).json({ error: message });
      return;
    }

    next();
  });
}
