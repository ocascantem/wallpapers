// src/services/videoService.js
// Cliente REST del API local (server/, systemd: wallpapers-api) — sustituye a Firestore.
// Los archivos de vídeo siguen en Cloudflare R2 (subida/borrado desde el navegador).
import { uploadToR2, deleteFromR2 } from './r2Service';
import { R2_CONFIG } from '../config/r2Config';

const API_BASE = `${import.meta.env.BASE_URL}api`; // p. ej. /wallpaperslive/api
const API_KEY = import.meta.env.VITE_API_KEY;

export const VIDEO_CATEGORIES = [
  { id: 'all', name: 'Todas', icon: '🗂️' },
  { id: 'anime', name: 'Anime', icon: '📺' },
  { id: 'christmas', name: 'Navidad', icon: '🎄' },
  { id: 'nature', name: 'Naturaleza', icon: '🗻' },
  { id: 'gaming', name: 'Gaming', icon: '🕹️' },
  { id: 'cars', name: 'Autos', icon: '🚗' },
  { id: 'galaxy', name: 'Galaxia', icon: '🌌' }
];

export const CLOCK_POSITIONS = [
  { id: 'top-right', name: 'Superior Derecha', icon: '↗️' },
  { id: 'top-center', name: 'Superior Centro', icon: '⬆️' },
  { id: 'top-left', name: 'Superior Izquierda', icon: '↖️' },
  { id: 'bottom-right', name: 'Inferior Derecha', icon: '↘️' },
  { id: 'bottom-center', name: 'Inferior Centro', icon: '⬇️' },
  { id: 'bottom-left', name: 'Inferior Izquierda', icon: '↙️' }
];

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Error ${res.status} en ${path}`);
  }
  return res.status === 204 ? null : res.json();
}

// Add new video reference
export const addVideo = async (videoData) => {
  try {
    await apiFetch('/videos', {
      method: 'POST',
      body: JSON.stringify({
        name: videoData.name,
        filename: videoData.filename,
        url: `${R2_CONFIG.publicUrl}/${videoData.filename}`,
        clockPosition: videoData.clockPosition || 'top-right',
        category: videoData.category || 'anime'
      })
    });
  } catch (error) {
    console.error('Error adding video:', error);
    throw error;
  }
};

// Delete video reference (y su archivo de R2)
export const deleteVideo = async (videoId, filename) => {
  try {
    await deleteFromR2(filename);
    await apiFetch(`/videos/${videoId}`, { method: 'DELETE' });
  } catch (error) {
    console.error('Error deleting video:', error);
    throw error;
  }
};

// Get video settings
export const getVideoSettings = async () => {
  try {
    return await apiFetch('/settings');
  } catch (error) {
    console.error('Error getting video settings:', error);
    return {};
  }
};

// Update auto-change interval
export const updateAutoChangeInterval = async (intervalMs) => {
  try {
    await apiFetch('/settings', {
      method: 'PATCH',
      body: JSON.stringify({ autoChangeInterval: intervalMs })
    });
  } catch (error) {
    console.error('Error updating interval:', error);
    throw error;
  }
};

// Delete all videos (registros del API + archivos de R2)
export const deleteAllVideos = async () => {
  try {
    const videos = await getVideos();

    for (const video of videos) {
      await deleteFromR2(video.filename);
    }

    await apiFetch('/videos', { method: 'DELETE' });
    return true;
  } catch (error) {
    console.error('Error deleting all videos:', error);
    throw error;
  }
};

// Upload video to R2 and add reference via API
export const uploadVideo = async (videoData) => {
  try {
    const file = videoData.file;
    const filename = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '')}`;

    await uploadToR2(file, filename);

    await addVideo({
      name: videoData.name,
      filename,
      category: videoData.category || 'anime',
      clockPosition: videoData.clockPosition || 'top-right'
    });
  } catch (error) {
    console.error('Error in uploadVideo:', error);
    throw error;
  }
};

// Update category
export const updateVideoCategory = async (videoId, category) => {
  try {
    await apiFetch(`/videos/${videoId}`, {
      method: 'PATCH',
      body: JSON.stringify({ category })
    });
  } catch (error) {
    console.error('Error updating video category:', error);
    throw error;
  }
};

// Get videos (el API ya devuelve ordenados por createdAt desc)
export const getVideos = async () => {
  try {
    const videos = await apiFetch('/videos');
    return videos.map(video => ({
      ...video,
      url: video.filename
        ? `${R2_CONFIG.publicUrl}/${video.filename}`
        : video.url
    }));
  } catch (error) {
    console.error('Error fetching videos:', error);
    const cachedData = localStorage.getItem('cachedVideos');
    return cachedData ? JSON.parse(cachedData) : [];
  }
};

// Update clock position for a video
export const updateClockPosition = async (videoId, position) => {
  try {
    await apiFetch(`/videos/${videoId}`, {
      method: 'PATCH',
      body: JSON.stringify({ clockPosition: position })
    });
    return true;
  } catch (error) {
    console.error('Error updating clock position:', error);
    throw error;
  }
};
