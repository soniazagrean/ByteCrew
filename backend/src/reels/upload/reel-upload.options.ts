import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { mkdirSync } from 'fs';
import { getVideoContainer, isDeclaredVideoTypeAcceptable, unsupportedVideoType } from './reel-file.pipe';
import { REEL_CAPTION_MAX_LENGTH, resolveReelUploadLimits } from './reel-upload.constants';
import { REEL_UPLOAD_DIR, ReelUploadStorage } from './reel-upload.storage';

export function reelUploadOptions(): MulterOptions {
  const { maxUploadBytes } = resolveReelUploadLimits();
  mkdirSync(REEL_UPLOAD_DIR, { recursive: true, mode: 0o700 });

  return {
    storage: new ReelUploadStorage(),
    limits: {
      fileSize: maxUploadBytes,
      files: 1,
      fields: 1,
      fieldSize: REEL_CAPTION_MAX_LENGTH * 4,
    },
    fileFilter: (_req, file, callback) => {
      const container = getVideoContainer(file.originalname);
      if (!container || !isDeclaredVideoTypeAcceptable(container, file.mimetype)) {
        return callback(unsupportedVideoType(), false);
      }
      callback(null, true);
    },
  };
}
