import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/errors";

export const ALLOWED_KYC_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export const MAX_KYC_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates file upload metadata (MIME allowlist & max size) before accepting KYC documents.
 * Optional ClamAV hook: run `clamscan --no-summary <file>` before moving uploaded files out of quarantine.
 */
export function validateUploadMetadata(req: Request, _res: Response, next: NextFunction) {
  const fileMime = String(req.headers["x-upload-mime"] || "");
  const fileSize = Number(req.headers["x-upload-size"] || 0);

  if (fileMime && !ALLOWED_KYC_MIME_TYPES.has(fileMime)) {
    return next(
      new AppError(
        "Unsupported file type. Allowed: JPEG, PNG, WEBP, PDF.",
        415,
        "UNSUPPORTED_MEDIA_TYPE"
      )
    );
  }
  if (fileSize > MAX_KYC_FILE_BYTES) {
    return next(new AppError("File exceeds 5MB upload limit.", 413, "FILE_TOO_LARGE"));
  }
  next();
}
