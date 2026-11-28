import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { getVideos, getVideoSettings, updateClockPosition, VIDEO_CATEGORIES, CLOCK_POSITIONS } from '../services/videoService';
import { FaArrowsAlt } from 'react-icons/fa';
import GlassClock from './GlassClock';
import '../css/VideoPlayer.css';

function VideoPlayer() {
  const [videos, setVideos] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [shuffledVideos, setShuffledVideos] = useState([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [autoChangeInterval, setAutoChangeInterval] = useState(5 * 60000); // Default 5 minutes
  const [showControls, setShowControls] = useState(false);
  const hideControlsTimeout = useRef(null);

  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const intervalRef = useRef(null); // Ref for the auto-change interval ID
  const fadeTimeoutRef = useRef(null); // Ref for the fade transition timer
  const longPressTimeoutRef = useRef(null); // Ref for the long press timer
  const prevSigRef = useRef(''); // firma de ids de filteredVideos: evita reshuffle cuando solo cambia metadata

  // Helper function to shuffle an array (Fisher-Yates algorithm)
  const shuffleArray = useCallback((array) => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; // Swap elements
    }
    return shuffled;
  }, []);

  // Fetch videos and categories
  useEffect(() => {
    const fetchVideosAndCategories = async () => {
      try {
        setIsLoading(true);
        const videoList = await getVideos();
        // console.log('Fetched videos:', videoList);

        if (videoList.length === 0) {
          setVideos([]);
          setCategories(VIDEO_CATEGORIES);
          setShuffledVideos([]);
          return;
        }

        localStorage.setItem('cachedVideos', JSON.stringify(videoList));
        setVideos(videoList);
        setCategories(VIDEO_CATEGORIES); // Mostrar siempre todas las categorías

      } catch (error) {
        console.error('Error in fetchVideosAndCategories:', error);
        const cachedData = localStorage.getItem('cachedVideos');
        if (cachedData) {
          try {
            const parsed = JSON.parse(cachedData);
            setVideos(parsed);
            setCategories(VIDEO_CATEGORIES);
          } catch (parseError) {
            console.error('Error parsing cached videos:', parseError);
            setVideos([]);
            setCategories(VIDEO_CATEGORIES);
            setShuffledVideos([]);
          }
        } else {
          setVideos([]);
          setCategories(VIDEO_CATEGORIES);
          setShuffledVideos([]);
        }
      } finally {
        // setIsLoading(false); // Loading state will be managed by video load events or shuffle completion
      }
    };
    fetchVideosAndCategories();
  }, []);

  // Memoize filtered videos based on selected category
  const filteredVideos = useMemo(() => {
    if (selectedCategory === 'all') return videos;
    return videos.filter(video => video.category === selectedCategory);
  }, [videos, selectedCategory]);

  // Shuffle filtered videos whenever the filtered list changes or videos are initially loaded
  useEffect(() => {
    const sig = filteredVideos.map(v => v.id).join(',');
    // Si solo cambió metadata (p. ej. clockPosition desde el botón "Mover reloj"),
    // sincroniza sin reshuffle para no saltar de vídeo.
    if (sig === prevSigRef.current) {
      setShuffledVideos(prev => prev.map(v => {
        const upd = filteredVideos.find(f => f.id === v.id);
        return upd ? { ...v, clockPosition: upd.clockPosition } : v;
      }));
      return;
    }
    prevSigRef.current = sig;
    if (filteredVideos.length > 0) {
      // console.log('Shuffling filtered videos. Count:', filteredVideos.length);
      const newShuffledList = shuffleArray(filteredVideos);
      setShuffledVideos(newShuffledList);
      setCurrentIndex(0); // Reset index to start from the beginning of the new shuffled list
      // setIsLoading(true); // Set loading true as we are about to load a new video - This is handled by currentVideo effect
    } else {
      // console.log('No filtered videos to shuffle.');
      setShuffledVideos([]);
      setCurrentIndex(0);
      if (videos.length > 0 && filteredVideos.length === 0 && selectedCategory !== 'all') {
        // This case means a category was selected with no videos, don't show main loading
        setIsLoading(false);
      } else if (videos.length === 0) {
        setIsLoading(false); // No videos at all
      }
    }
  }, [filteredVideos, shuffleArray, videos.length, selectedCategory]);


  // Determine the current video from the shuffled list
  const currentVideo = useMemo(() => {
    if (shuffledVideos.length === 0) return null;
    // Ensure currentIndex is always valid
    const validIndex = currentIndex % shuffledVideos.length;
    return shuffledVideos[validIndex];
  }, [shuffledVideos, currentIndex]);

  // Fetch video player settings (e.g., auto-change interval)
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const settings = await getVideoSettings();
        if (settings && settings.autoChangeInterval) {
          setAutoChangeInterval(settings.autoChangeInterval);
        }
      } catch (error) {
        console.error('Error fetching settings:', error);
      }
    };
    fetchSettings();
  }, []);

  // Define nextVideo and prevVideo before their usage in useEffect hooks
  const nextVideo = useCallback(() => {
    // Clear any ongoing fade timeout at the beginning
    if (fadeTimeoutRef.current) {
      clearTimeout(fadeTimeoutRef.current);
      fadeTimeoutRef.current = null; // Good practice to nullify
    }

    if (shuffledVideos.length > 0) {
      // Start fade out
      if (videoRef.current) {
        videoRef.current.classList.add('fading-out');
      }
      // Wait for fade out to complete, then change video
      fadeTimeoutRef.current = setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % shuffledVideos.length);
        // setIsLoading(true) is handled by the useEffect when currentVideo changes
        // The 'fading-out' class will be removed in onLoadedData
      }, 500); // Match CSS transition duration
    }
  }, [shuffledVideos.length]);

  const prevVideo = useCallback(() => {
    // Clear any ongoing fade timeout at the beginning
    if (fadeTimeoutRef.current) {
      clearTimeout(fadeTimeoutRef.current);
      fadeTimeoutRef.current = null; // Good practice to nullify
    }

    if (shuffledVideos.length > 0) {
       if (videoRef.current) {
        videoRef.current.classList.add('fading-out');
      }
      fadeTimeoutRef.current = setTimeout(() => {
        setCurrentIndex((prev) => prev === 0 ? shuffledVideos.length - 1 : prev - 1);
      }, 500); // Match CSS transition duration
    }
  }, [shuffledVideos.length]);


  // Handle automatic video change
  useEffect(() => {
    // Clear any existing interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    if (!autoChangeInterval || shuffledVideos.length <= 1) { // No need to interval if 0 or 1 video
        return;
    }

    // console.log(`Setting up auto-change interval: ${autoChangeInterval}ms for ${shuffledVideos.length} videos.`);
    intervalRef.current = setInterval(() => {
      // console.log('Auto-changing video...');
      // setCurrentIndex(prevIndex => (prevIndex + 1) % shuffledVideos.length); // Replaced by nextVideo for fade
      nextVideo();
    }, autoChangeInterval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        // console.log('Cleared auto-change interval.');
      }
    };
  }, [autoChangeInterval, shuffledVideos.length, nextVideo]); // Added nextVideo dependency

  const handleRefresh = useCallback(async () => {
    console.log('Refreshing videos...');
    // Clear existing interval before fetching new videos
    if (intervalRef.current) {
        clearInterval(intervalRef.current);
    }
    if (fadeTimeoutRef.current) { // Clear fade timeout as well
        // console.log('Clearing fade timeout on refresh');
        clearTimeout(fadeTimeoutRef.current);
    }
    try {
      setIsLoading(true);
      const videoList = await getVideos();
      localStorage.setItem('cachedVideos', JSON.stringify(videoList));
      setVideos(videoList); // This will trigger filteredVideos and then the shuffle effect

      const existingCategories = [...new Set(videoList.map(v => v.category))].filter(Boolean);
      const availableCategories = VIDEO_CATEGORIES.filter(cat =>
        cat.id === 'all' || existingCategories.includes(cat.id)
      );
      setCategories(availableCategories);

      const settings = await getVideoSettings();
      if (settings?.autoChangeInterval) {
        setAutoChangeInterval(settings.autoChangeInterval);
      }
      // setCurrentIndex(0); // The shuffle effect will reset the index
      // console.log('Refresh successful. Videos:', videoList.length);
    } catch (error) {
      console.error('Error refreshing videos:', error);
      setIsLoading(false); // Ensure loading is false on error
    }
    // setIsLoading(false) will be handled by video load events or shuffle effect
  }, [shuffleArray]); // Added shuffleArray for completeness, though it's stable

  // Cicla la posición del reloj del vídeo actual (↗ → ↑ → ↖ → ↘ → ↓ → ↙ → ↗) y la guarda en el API
  const moveClock = useCallback(async () => {
    if (!currentVideo) return;
    const idx = CLOCK_POSITIONS.findIndex(p => p.id === (currentVideo.clockPosition || 'top-right'));
    const next = CLOCK_POSITIONS[(idx + 1) % CLOCK_POSITIONS.length].id;
    const updatedVideos = videos.map(v => v.id === currentVideo.id ? { ...v, clockPosition: next } : v);
    setVideos(updatedVideos);
    setShuffledVideos(prev => prev.map(v => v.id === currentVideo.id ? { ...v, clockPosition: next } : v));
    localStorage.setItem('cachedVideos', JSON.stringify(updatedVideos));
    try {
      await updateClockPosition(currentVideo.id, next);
    } catch (error) {
      console.error('Error guardando posición del reloj:', error);
    }
  }, [currentVideo, videos]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(err => {
        console.error(`Error al intentar modo pantalla completa: ${err.message}`, err);
      });
    } else {
      document.exitFullscreen().catch(err => {
        console.error(`Error al salir de pantalla completa: ${err.message}`, err);
      });
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play().catch(error => console.error("Error playing video:", error));
    }
    setIsPlaying(prev => !prev);
  }, [isPlaying]);

  useEffect(() => {
    if (currentVideo) {
      // Cuando currentVideo se actualiza a un nuevo video, establece isLoading en true.
      // El manejador onLoadedData para el elemento <video> establecerá isLoading en false
      // una vez que el video haya cargado suficientes datos para reproducirse.
      // console.log('useEffect [currentVideo changed]: Nuevo currentVideo es', currentVideo.name, '. Estableciendo isLoading en true.');
      setIsLoading(true); // Asumir carga cuando currentVideo cambia
    } else if (videos.length > 0 && shuffledVideos.length === 0 && selectedCategory !== 'all') {
      // Este caso maneja cuando se selecciona una categoría que no tiene videos.
      // Queremos asegurarnos de que isLoading sea false para mostrar el mensaje "No hay videos en la categoría".
      // console.log(`useEffect [currentVideo changed]: No hay videos para la categoría ${selectedCategory}. Estableciendo isLoading en false.`);
      setIsLoading(false);
    }
    // Si currentVideo es null porque no hay videos en absoluto (videos.length === 0),
    // isLoading es manejado por el efecto de barajado o el efecto de carga inicial de datos.
  }, [currentVideo, videos.length, shuffledVideos.length, selectedCategory]);

  // Handlers for long press to change video
  const handleMouseDown = useCallback(() => {
    // Clear any existing timer
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
    }
    // Start a new timer only if there are videos to switch to
    if (shuffledVideos.length > 1) {
      longPressTimeoutRef.current = setTimeout(() => {
        // console.log('Long press (5s) detected, changing to next video.');
        nextVideo();
      }, 5000); // 5 seconds
    }
  }, [nextVideo, shuffledVideos.length]);

  const handleMouseUpOrLeave = useCallback(() => {
    // Clear the timer if the mouse button is released or leaves the area before 5 seconds
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
  }, []);

  // Effect to add/remove event listeners for long press on the container
  useEffect(() => {
    const containerElement = containerRef.current;
    if (containerElement) {
      containerElement.addEventListener('mousedown', handleMouseDown);
      containerElement.addEventListener('mouseup', handleMouseUpOrLeave);
      containerElement.addEventListener('mouseleave', handleMouseUpOrLeave); // Also clear on mouse leave
      return () => {
        containerElement.removeEventListener('mousedown', handleMouseDown);
        containerElement.removeEventListener('mouseup', handleMouseUpOrLeave);
        containerElement.removeEventListener('mouseleave', handleMouseUpOrLeave);
        if (longPressTimeoutRef.current) { // Cleanup timer on component unmount or re-render
          clearTimeout(longPressTimeoutRef.current);
        }
      };
    }
  }, [handleMouseDown, handleMouseUpOrLeave]);

  const handleCategoryChange = useCallback((category) => {
    // console.log('Category changed to:', category);
    setSelectedCategory(category);
    // setCurrentIndex(0); // This will be handled by the shuffle effect when filteredVideos changes
    // setIsLoading(true); // Also handled by shuffle effect or video load
  }, []);

  useEffect(() => {
    const handleMouseMove = () => {
      setShowControls(true);
      clearTimeout(hideControlsTimeout.current);
      hideControlsTimeout.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      clearTimeout(hideControlsTimeout.current);
    };
  }, []);

  // Effect to play/pause video when isPlaying or currentVideo changes
  useEffect(() => {
    if (videoRef.current) {
      if (isPlaying && currentVideo) {
        videoRef.current.play().catch(error => {
          console.error('Error attempting to play video:', error);
          // Potentially handle autoplay block or other errors
        });
      } else {
        videoRef.current.pause();
      }
    }
  }, [isPlaying, currentVideo]); // Re-run when isPlaying or currentVideo changes

  // Cleanup fade timeout on unmount
  useEffect(() => {
    return () => {
        if (fadeTimeoutRef.current) {
            clearTimeout(fadeTimeoutRef.current);
        }
    }
  }, []);


  if (videos.length === 0 && isLoading) { // Initial loading state before any videos are fetched
    return <div className="text-white text-center video-container-message">Cargando videos iniciales...</div>;
  }

  if (videos.length > 0 && filteredVideos.length === 0 && selectedCategory !== 'all' && !isLoading) {
    return (
      <div className="video-container video-container-message">
        <div className="text-white text-center">
          No hay videos en la categoría seleccionada.
        </div>
        <div className={`video-controls show`}> {/* Always show controls in this state */}
          <select
            className="control-btn category-select"
            value={selectedCategory}
            onChange={(e) => handleCategoryChange(e.target.value)}
            title={`Categoría: ${selectedCategory === 'all' ? 'Todas' : categories.find(c => c.id === selectedCategory)?.name}`}
          >
            {categories.map(category => (
              <option key={category.id} value={category.id}>
                {category.icon}
              </option>
            ))}
          </select>
          <button
            className="btn btn-light btn-sm control-btn"
            onClick={handleRefresh}
            title="Refrescar videos"
          >
            🔄
          </button>
        </div>
      </div>
    );
  }
  
  if (shuffledVideos.length === 0 && !isLoading) { // After initial load, if no videos at all or no filtered videos for 'all'
     return (
      <div className="video-container video-container-message">
        <div className="text-white text-center">
          No hay videos disponibles para mostrar. Intenta refrescar o subir nuevos videos.
        </div>
         <div className={`video-controls show`}> {/* Always show controls in this state */}
          <select
            className="control-btn category-select"
            value={selectedCategory}
            onChange={(e) => handleCategoryChange(e.target.value)}
            title={`Categoría: ${selectedCategory === 'all' ? 'Todas' : categories.find(c => c.id === selectedCategory)?.name}`}
          >
            {categories.map(category => (
              <option key={category.id} value={category.id}>
                {category.icon}
              </option>
            ))}
          </select>
          <button
            className="btn btn-light btn-sm control-btn"
            onClick={handleRefresh}
            title="Refrescar videos"
          >
            🔄
          </button>
        </div>
      </div>
    );
  }


  return (
    <div className="video-container" ref={containerRef}>
      <GlassClock position={currentVideo?.clockPosition || 'top-right'} />

      {currentVideo && (
        <>
          <video
            key={currentVideo.id || currentVideo.url} // Use a stable key like id if available
            ref={videoRef} // Keep single ref for the currently rendered video element
            className="video-player"
            // autoPlay // Autoplay is handled by useEffect based on isPlaying state
            loop
            muted // Keep muted for autoplay policies, user can unmute if controls are added
            playsInline
            src={currentVideo.url}
            onLoadStart={() => {
              // console.log('Video load start:', currentVideo.name);
              setIsLoading(true);
            }}
            onLoadedData={() => {
              // console.log('Video loaded data:', currentVideo.name);
              setIsLoading(false);
              // Remove fade out class once new video is loaded
              if (videoRef.current) {
                 videoRef.current.classList.remove('fading-out');
              }
              if (isPlaying && videoRef.current) {
                videoRef.current.play().catch(error => console.error("Error playing video onLoadedData:", error));
              }
            }}
            onEnded={() => { // Handle video ending for non-looping (if loop is removed) or just for logging
                console.log('Video ended:', currentVideo.name);
                // If not looping and autoChange is on, this could be a place to trigger nextVideo
                // but setInterval already handles it. If loop is false, nextVideo() could be called here.
            }}
            onError={(e) => {
              console.error('Video error:', {
                name: currentVideo.name,
                url: currentVideo.url,
                error: e.target.error?.message,
                code: e.target.error?.code,
                networkState: e.target.networkState,
                readyState: e.target.readyState,
                currentVideoObject: currentVideo
              });
              setIsLoading(false);
              // Attempt to play the next video after a short delay if there are multiple videos
              if (shuffledVideos.length > 1) {
                // console.log('Error loading video, attempting to play next video in 3 seconds...');
                setTimeout(nextVideo, 3000); // Add a small delay before trying the next one
              }
            }}
          />

          {isLoading && ( // Show loader if isLoading is true AND there's a current video
            <div className="video-loading">
              <div className="loading-container">
                <div className="spinner-border text-light" role="status">
                  <span className="visually-hidden">Cargando...</span>
                </div>
                <div className="loading-percentage">
                  Cargando...
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <div className={`video-controls ${showControls || !isPlaying ? 'show' : ''}`}>
        <button
          className="btn btn-light btn-sm control-btn"
          onClick={prevVideo}
          disabled={shuffledVideos.length <= 1}
          title="Video Anterior"
        >
          ⏮
        </button>
        <button
          className="btn btn-light btn-sm control-btn"
          onClick={togglePlay}
          disabled={!currentVideo}
          title={isPlaying ? 'Pausar' : 'Reproducir'}
        >
          {isPlaying ? '⏸' : '▶️'}
        </button>
        <button
          className="btn btn-light btn-sm control-btn"
          onClick={nextVideo}
          disabled={shuffledVideos.length <= 1}
          title="Siguiente Video"
        >
          ⏭
        </button>
        <select
          className="control-btn category-select"
          value={selectedCategory}
          onChange={(e) => handleCategoryChange(e.target.value)}
          title={`Categoría: ${selectedCategory === 'all' ? 'Todas' : categories.find(c => c.id === selectedCategory)?.name || selectedCategory}`}
          disabled={categories.length <=1}
        >
          {categories.map(category => (
            <option key={category.id} value={category.id}>
              {category.icon}
            </option>
          ))}
        </select>
        <button
          className="btn btn-light btn-sm control-btn"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Salir de Pantalla Completa' : 'Pantalla Completa'}
        >
          {isFullscreen ? '⊡' : '⛶'}
        </button>
        <button
          className="btn btn-light btn-sm control-btn"
          onClick={moveClock}
          disabled={!currentVideo}
          title="Mover reloj a la siguiente posición (se guarda para este vídeo)"
        >
          <FaArrowsAlt />
        </button>
        <button
          className="btn btn-light btn-sm control-btn"
          onClick={handleRefresh}
          title="Refrescar videos"
        >
          🔄
        </button>
      </div>
    </div>
  );
}

export default VideoPlayer;
