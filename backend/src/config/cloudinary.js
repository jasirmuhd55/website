const path = require('path');
const { v2: cloudinary } = require('cloudinary');
const { logServerError } = require('../utils/safeLogger');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

function getCloudinaryCredentials() {
  return {
    cloud_name: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
    api_key: (process.env.CLOUDINARY_API_KEY || '').trim(),
    api_secret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
    folder: (process.env.CLOUDINARY_FOLDER || 'pureglow/products').trim().replace(/^\/+|\/+$/g, '')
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

/**
 * Extract a Cloudinary public_id from an image URL ONLY if it belongs to this
 * account's cloud_name and configured CLOUDINARY_FOLDER.
 */
function extractCloudinaryPublicId(imageUrl) {
  const raw = String(imageUrl || '').trim();
  if (!raw) return null;

  const { cloud_name, folder } = getCloudinaryCredentials();
  if (!cloud_name || !folder) return null;

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }
  if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') {
    return null;
  }

  const uploadPrefix = `/${cloud_name}/image/upload/`;
  if (!parsed.pathname.startsWith(uploadPrefix)) {
    return null;
  }

  const remainder = parsed.pathname.slice(uploadPrefix.length);
  if (!remainder) return null;

  const segments = remainder.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  // Strip any transformation segments before the version segment (e.g. v1730000000)
  const versionIdx = segments.findIndex((seg) => /^v\d+$/.test(seg));
  let assetSegments;
  if (versionIdx !== -1) {
    assetSegments = segments.slice(versionIdx + 1);
  } else {
    let startIdx = 0;
    while (
      startIdx < segments.length - 1 &&
      (segments[startIdx].includes(',') || /^[a-z]{1,3}_/.test(segments[startIdx]))
    ) {
      startIdx += 1;
    }
    assetSegments = segments.slice(startIdx);
  }

  if (assetSegments.length === 0) return null;

  let joined;
  try {
    joined = decodeURIComponent(assetSegments.join('/'));
  } catch {
    return null;
  }

  // Remove trailing file extension (e.g. .jpg, .png, .webp, .gif)
  const publicId = joined.replace(/\.[a-zA-Z0-9]+$/, '');
  if (!publicId || publicId.includes('..')) {
    return null;
  }

  // Safety guard: only allow deleting assets inside this app's configured folder
  if (!publicId.startsWith(`${folder}/`)) {
    return null;
  }

  return publicId;
}

/**
 * Safely delete an unused image from Cloudinary by URL.
 * Never throws so cleanup failures never break product updates or deletions.
 */
async function deleteCloudinaryImageByUrl(imageUrl) {
  if (!isCloudinaryConfigured()) {
    return { deleted: false, skipped: true, reason: 'cloudinary_not_configured' };
  }

  const publicId = extractCloudinaryPublicId(imageUrl);
  if (!publicId) {
    return { deleted: false, skipped: true, reason: 'not_managed_cloudinary_url' };
  }

  initCloudinary();

  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
      invalidate: true
    });
    const deleted = result?.result === 'ok';
    return {
      deleted,
      skipped: !deleted && result?.result === 'not found',
      public_id: publicId,
      result: result?.result || 'unknown'
    };
  } catch (err) {
    logServerError('[CLOUDINARY] Failed to delete unused image:', err);
    return {
      deleted: false,
      skipped: false,
      public_id: publicId,
      error: err.message
    };
  }
}

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  extractCloudinaryPublicId,
  deleteCloudinaryImageByUrl
};
