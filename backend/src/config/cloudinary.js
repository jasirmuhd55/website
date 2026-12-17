const { v2: cloudinary } = require('cloudinary');
require('dotenv').config();

function getCloudinaryCredentials() {
  return {
    cloud_name: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
    api_key: (process.env.CLOUDINARY_API_KEY || '').trim(),
    api_secret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
    folder: (process.env.CLOUDINARY_FOLDER || 'pureglow/products').trim()
  };
}

function isCloudinaryConfigured() {
  const { cloud_name, api_key, api_secret } = getCloudinaryCredentials();
  return Boolean(cloud_name && api_key && api_secret);
}

function initCloudinary() {
  const { cloud_name, api_key, api_secret } = getCloudinaryCredentials();
  if (cloud_name && api_key && api_secret) {
    cloudinary.config({
      cloud_name,
      api_key,
      api_secret,
      secure: true
    });
  }
}

initCloudinary();

/**
 * Stream an in-memory file buffer directly to Cloudinary (no local disk storage).
 */
function uploadBufferToCloudinary(buffer, options = {}) {
  initCloudinary();
  const { folder } = getCloudinaryCredentials();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
        ...options
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve(result);
      }
    );

    stream.end(buffer);
  });
}

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  uploadBufferToCloudinary
};
