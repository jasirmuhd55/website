const multer = require('multer');

// Store uploaded file only in memory so it can be streamed straight to Cloudinary
const storage = multer.memoryStorage();

const uploadProductImage = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowed.includes(file.mimetype)) return cb(null, true);
    return cb(new Error('Only JPG, PNG, WEBP, and GIF images are allowed.'));
  }
});

module.exports = { uploadProductImage };
