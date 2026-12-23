import multer from "multer";

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      const error = new Error("Image must be a JPG, PNG, or WebP file.");
      error.statusCode = 400;
      return callback(error);
    }
    callback(null, true);
  }
});

function parseSingleImage(fieldName) {
  return function parseImage(req, res, next) {
    imageUpload.single(fieldName)(req, res, error => {
      if (error) {
        error.statusCode = 400;
        return next(error);
      }
      if (req.file && !matchesImageSignature(req.file.buffer, req.file.mimetype)) {
        const invalidImage = new Error("Image contents do not match the selected JPG, PNG, or WebP format.");
        invalidImage.statusCode = 400;
        return next(invalidImage);
      }
      next();
    });
  };
}

export function matchesImageSignature(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer)) return false;
  if (mimeType === "image/jpeg") return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === "image/png") return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === "image/webp") return buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  return false;
}

export const parseShopLogo = parseSingleImage("logo");
export const parseProductImage = parseSingleImage("image");
