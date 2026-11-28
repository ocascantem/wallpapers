import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { R2_CONFIG } from '../config/r2Config';

const s3Client = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_CONFIG.accountId}.r2.cloudflarestorage.com`,
  forcePathStyle: true, // R2 solo soporta path-style (el cert TLS no cubre bucket como subdominio)
  credentials: {
    accessKeyId: R2_CONFIG.accessKeyId,
    secretAccessKey: R2_CONFIG.secretAccessKey,
  }
});

export const uploadToR2 = async (file, filename) => {
  try {
    // Convert File to ArrayBuffer for proper upload
    const arrayBuffer = await file.arrayBuffer();
    
    const command = new PutObjectCommand({
      Bucket: R2_CONFIG.bucketName,
      Key: filename,
      Body: arrayBuffer, // Use ArrayBuffer instead of File object
      ContentType: file.type
    });

    await s3Client.send(command);
    return {
      success: true,
      filename
    };

  } catch (error) {
    console.error('Error in uploadToR2:', error);
    throw error;
  }
};

export const deleteFromR2 = async (filename) => {
  try {
    const command = new DeleteObjectCommand({
      Bucket: R2_CONFIG.bucketName,
      Key: filename // Remove path prefix
    });

    await s3Client.send(command);
    return true;
  } catch (error) {
    console.error('Error deleting from R2:', error);
    throw error;
  }
};

export const uploadMultipleToR2 = async (files, onProgress) => {
  const results = [];
  const errors = [];
  let totalProgress = 0;

  for (let i = 0; i < files.length; i++) {
    try {
      const file = files[i];
      const result = await uploadToR2(file, (progress) => {
        // Calculate overall progress
        const fileProgress = progress / files.length;
        const overallProgress = Math.round(totalProgress + fileProgress);
        onProgress?.(overallProgress);
      });

      results.push(result);
      totalProgress += (100 / files.length);
    } catch (error) {
      errors.push({
        filename: files[i].name,
        error: error.message
      });
    }
  }

  return {
    successes: results,
    errors: errors
  };
};