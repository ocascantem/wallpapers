import config from '../config/config';
import { db } from './config';
import {
  collection,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  setDoc,
  getDoc,
  query,
  orderBy,
  updateDoc
} from 'firebase/firestore';
import { uploadToR2, deleteFromR2 } from '../services/r2Service';
import { R2_CONFIG } from '../config/r2Config';

export const VIDEO_CATEGORIES = [
  { id: 'all', name: 'Todas', icon: '🗂️' },
  { id: 'anime', name: 'Anime', icon: '📺' },
  { id: 'christmas', name: 'Navidad', icon: '🎄' },
  { id: 'nature', name: 'Naturaleza', icon: '🗻' },
  { id: 'gaming', name: 'Gaming', icon: '🕹️' },
  { id: 'cars', name: 'Autos', icon: '🚗' },
  { id: 'galaxy', name: 'Galaxia', icon: '🌌' }  // Add new category
];

// Add CLOCK_POSITIONS export
export const CLOCK_POSITIONS = [
  { id: 'top-right', name: 'Superior Derecha', icon: '↗️' },
  { id: 'top-center', name: 'Superior Centro', icon: '⬆️' },
  { id: 'top-left', name: 'Superior Izquierda', icon: '↖️' },
  { id: 'bottom-right', name: 'Inferior Derecha', icon: '↘️' },
  { id: 'bottom-center', name: 'Inferior Centro', icon: '⬇️' },
  { id: 'bottom-left', name: 'Inferior Izquierda', icon: '↙️' }
];

// Add new video reference to Firebase
export const addVideo = async (videoData) => {
  try {
    await addDoc(collection(db, 'videos'), {
      name: videoData.name,
      filename: videoData.filename,
      url: `${R2_CONFIG.publicUrl}/${videoData.filename}`,
      clockPosition: videoData.clockPosition || 'top-right', // Ensure this is included
      category: videoData.category || 'anime',
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error adding video:', error);
    throw error;
  }
};

// Delete video reference from Firebase
export const deleteVideo = async (videoId, filename) => {
  try {
    // Delete from R2
    await deleteFromR2(filename);
    
    // Delete from Firestore
    await deleteDoc(doc(db, 'videos', videoId));
  } catch (error) {
    console.error('Error deleting video:', error);
    throw error;
  }
};

// Get video settings
export const getVideoSettings = async () => {
  try {
    const docRef = doc(db, 'settings', 'global');
    const docSnap = await getDoc(docRef);
    return docSnap.exists() ? docSnap.data() : {};
  } catch (error) {
    console.error('Error getting video settings:', error);
    return {};
  }
};

// Update auto-change interval
export const updateAutoChangeInterval = async (intervalMs) => {
  try {
    const settingsRef = doc(db, "settings", "global");
    await setDoc(settingsRef, { autoChangeInterval: intervalMs }, { merge: true });
  } catch (error) {
    console.error('Error updating interval:', error);
    throw error;
  }
};

// Sync videos from GitHub to Firebase
export const syncVideosWithFirebase = async () => {
  try {
    const githubVideos = await getGitHubVideosList();
    const firebaseVideos = await listVideos();
    
    const existingFilenames = firebaseVideos.map(v => v.filename);
    const newVideos = githubVideos.filter(v => !existingFilenames.includes(v.filename));
    
    for (const video of newVideos) {
      await addVideo(video);
    }
    
    return newVideos.length;
  } catch (error) {
    console.error('Error syncing videos:', error);
    throw error;
  }
};

// Delete all videos from Firebase
export const deleteAllVideos = async () => {
  try {
    const snapshot = await getDocs(collection(db, 'videos'));
    const videos = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Eliminar archivos de R2
    for (const video of videos) {
      await deleteFromR2(video.filename);
    }

    // Eliminar registros de Firebase
    const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
    await Promise.all(deletePromises);

    return true;
  } catch (error) {
    console.error('Error deleting all videos:', error);
    throw error;
  }
};

// Upload video to GitHub and add reference to Firebase
export const uploadVideo = async (videoData) => {
  try {
    // First upload to R2
    const file = videoData.file;
    const filename = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '')}`;
    
    // Upload file to R2
    await uploadToR2(file, filename);

    // Then add reference to Firebase with clockPosition
    await addDoc(collection(db, 'videos'), {
      name: videoData.name,
      filename: filename,
      category: videoData.category || 'anime',
      clockPosition: videoData.clockPosition || 'top-right', // Add this line
      createdAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error in uploadVideo:', error);
    throw error;
  }
};

// Helper function to convert file to base64
const fileToBase64 = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64String = reader.result
        .replace('data:', '')
        .replace(/^.+,/, '');
      resolve(base64String);
    };
    reader.onerror = error => reject(error);
  });
};

// Add new function to update category
export const updateVideoCategory = async (videoId, category) => {
  try {
    const videoRef = doc(db, 'videos', videoId);
    await setDoc(videoRef, { category }, { merge: true });
  } catch (error) {
    console.error('Error updating video category:', error);
    throw error;
  }
};

// New getVideos function with URL fix
export const getVideos = async () => {
  try {
    const videosRef = collection(db, 'videos');
    const q = query(videosRef, orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      console.warn('No videos found in Firestore');
      return [];
    }

    return querySnapshot.docs.map(doc => {
      const data = doc.data();
      // Direct URL construction without extra path segments
      const baseUrl = 'https://pub-c8f03214da244bea90841eb6e28495a9.r2.dev';
      const url = data.filename ? `${baseUrl}/${data.filename}` : null;
      
      return {
        id: doc.id,
        ...data,
        url: url || data.url // Fallback to stored URL if exists
      };
    });
  } catch (error) {
    console.error('Error fetching videos:', error);
    const cachedData = localStorage.getItem('cachedVideos');
    return cachedData ? JSON.parse(cachedData) : [];
  }
};

// Update clock position for a video
export const updateClockPosition = async (videoId, position) => {
  try {
    const videoRef = doc(db, 'videos', videoId);
    await updateDoc(videoRef, {
      clockPosition: position
    });
    return true;
  } catch (error) {
    console.error('Error updating clock position:', error);
    throw error;
  }
};