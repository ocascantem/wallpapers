import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { FaCloudUploadAlt, FaVideo, FaTimes } from 'react-icons/fa';
import Swal from 'sweetalert2';
import {
  uploadVideo,
  getVideos,
  getVideoSettings,
  updateAutoChangeInterval,
  VIDEO_CATEGORIES,
  CLOCK_POSITIONS,
  deleteVideo,
  updateClockPosition, // Add this import
  updateVideoCategory, // Assuming this function exists for category updates
  // deleteAllVideos, // Assuming this function exists if you plan to use it
} from '../services/videoService';

function Admin() {
  const [file, setFile] = useState(null);
  const [videos, setVideos] = useState([]);
  const [interval, setInterval] = useState(5);
  const [loading, setLoading] = useState(false);
  const [messageQueue, setMessageQueue] = useState([]);
  const [currentMessage, setCurrentMessage] = useState(null);
  const [messageType, setMessageType] = useState('info');
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [previewFiles, setPreviewFiles] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentFileIndex, setCurrentFileIndex] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState('anime'); // Default category
  const [selectedClockPosition, setSelectedClockPosition] = useState('top-right');
  const itemsPerPage = 5;
  const timeoutRef = useRef(null);

  // Helper function to generate pagination items (numbers and ellipses)
  const getPaginationItems = (currentPage, totalPages, pageRangeDisplayed = 5) => {
    const items = new Set();
    const halfRange = Math.floor(pageRangeDisplayed / 2);

    // Always add first page
    items.add(1);

    // Calculate start and end for the middle range
    let startRange = Math.max(2, currentPage - halfRange);
    let endRange = Math.min(totalPages - 1, currentPage + halfRange);

    // Adjust range if it's too small due to being near the beginning or end
    if (currentPage - halfRange < 2) {
      endRange = Math.min(totalPages - 1, startRange + pageRangeDisplayed - 2);
    }
    if (currentPage + halfRange > totalPages - 1) {
      startRange = Math.max(2, endRange - pageRangeDisplayed + 2);
    }

    // Add ellipsis if there's a gap after the first page
    if (startRange > 2) {
      items.add('...');
    }

    // Add pages in the middle range
    for (let i = startRange; i <= endRange; i++) {
      items.add(i);
    }

    // Add ellipsis if there's a gap before the last page
    if (endRange < totalPages - 1) {
      items.add('...');
    }

    // Always add last page if totalPages > 1
    if (totalPages > 1) {
      items.add(totalPages);
    }
    
    // Convert Set to Array to maintain order for mapping
    // The Set naturally handles uniqueness and ordering for numbers,
    // but the ellipses need to be placed logically.
    // A more robust way to ensure order with ellipses:
    const finalItems = [];
    if (items.has(1)) finalItems.push(1);

    let lastPushed = 1;
    const sortedNumericItems = Array.from(items).filter(item => typeof item === 'number').sort((a, b) => a - b);
    
    for (const item of sortedNumericItems) {
      if (item === 1 && finalItems.includes(1)) continue; // Already added
      if (item === totalPages && items.has('...') && lastPushed < item -1 && !finalItems.includes('...')) {
         // check if last ellipsis before last page is needed
         if (endRange < totalPages -1 && !finalItems.some(fi => fi === '...' && finalItems.indexOf(fi) > finalItems.indexOf(endRange))) {
            finalItems.push('...');
         }
      } else if (item > lastPushed + 1 && !finalItems.includes('...')) {
        // Check if an ellipsis was already added for this gap
        const lastEllipsisIndex = finalItems.lastIndexOf('...');
        const lastNumericInFinal = finalItems.filter(fi => typeof fi === 'number').pop();
        if (lastEllipsisIndex === -1 || (lastNumericInFinal && item > lastNumericInFinal +1) ) {
           if (item > 2 && lastPushed === 1) finalItems.push('...'); // Ellipsis after first page
        }
      }
      if (!finalItems.includes(item)) {
        finalItems.push(item);
      }
      lastPushed = item;
    }
     // Ensure last page is added if not present and totalPages > 1
    if (totalPages > 1 && !finalItems.includes(totalPages)) {
        if (endRange < totalPages - 1 && !finalItems.some(fi => fi === '...' && finalItems.indexOf(fi) > finalItems.indexOf(endRange))) {
             finalItems.push('...');
        }
        finalItems.push(totalPages);
    }
    // A simpler approach for ordering if the above is too complex or buggy:
    // return Array.from(items); // This might not preserve logical order of ellipses perfectly
    // For a more controlled approach:
    const orderedItems = [];
    const allPages = Array.from({ length: totalPages }, (_, i) => i + 1);
    let lastAdded = 0;

    if (totalPages <= pageRangeDisplayed + 2) { // Show all pages if few enough
        return allPages;
    }

    orderedItems.push(1); // First page

    if (currentPage - halfRange > 2) {
        orderedItems.push('...');
    }

    for (let i = Math.max(2, currentPage - halfRange); i <= Math.min(totalPages - 1, currentPage + halfRange); i++) {
        if (!orderedItems.includes(i)) {
            orderedItems.push(i);
        }
    }
    
    if (currentPage + halfRange < totalPages - 1) {
        if (!orderedItems.includes('...')) { // Avoid double ellipsis if already added
             const lastNumeric = orderedItems.filter(item => typeof item === 'number').pop();
             if (totalPages -1 > lastNumeric +1 ) orderedItems.push('...');
        } else {
            // check if the existing ellipsis is correctly placed
            const ellipsisIndex = orderedItems.lastIndexOf('...');
            const lastNumBeforeEllipsis = orderedItems.slice(0, ellipsisIndex).filter(item => typeof item === 'number').pop();
            if (lastNumBeforeEllipsis && totalPages -1 > lastNumBeforeEllipsis + pageRangeDisplayed - (orderedItems.filter(i => typeof i === 'number').length -2) ) {
                // Ellipsis might be misplaced, this logic can be complex.
                // For simplicity, if an ellipsis is there, we assume it's for a valid gap.
            }
        }
    }
    
    if (totalPages > 1 && !orderedItems.includes(totalPages)) {
        orderedItems.push(totalPages); // Last page
    }
    // Remove duplicate '...' if any (e.g. if pageRangeDisplayed is small and currentPage is near edges)
    const finalOrderedItems = orderedItems.reduce((acc, curr, idx, arr) => {
        if (curr === '...' && arr[idx -1] === '...') {
            return acc;
        }
        // Ensure '...' is not directly next to a number it's replacing
        if (curr === '...' && typeof arr[idx-1] === 'number' && typeof arr[idx+1] === 'number' && arr[idx+1] === arr[idx-1] + 1) {
            return acc;
        }
        acc.push(curr);
        return acc;
    }, []);


    return finalOrderedItems;
  };
  
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  // currentVideos is calculated below, after videos state is updated.
  const totalPages = Math.ceil(videos.length / itemsPerPage);
  const paginationItems = getPaginationItems(currentPage, totalPages);


  useEffect(() => {
    const fetchData = async () => {
      const videoList = await getVideos();
      setVideos(videoList);
      const settings = await getVideoSettings();
      if (settings.autoChangeInterval) {
        setInterval(settings.autoChangeInterval / 60000);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (!currentMessage && messageQueue.length > 0) {
      const { text, type } = messageQueue[0];
      setCurrentMessage(text);
      setMessageType(type);
      setMessageQueue((prev) => prev.slice(1));
    }
  }, [messageQueue, currentMessage]);

  useEffect(() => {
    if (currentMessage) {
      timeoutRef.current = setTimeout(() => {
        setCurrentMessage(null);
      }, 4000);
    }
    return () => clearTimeout(timeoutRef.current);
  }, [currentMessage]);

  const showMessage = (text, type = 'info') => {
    setMessageQueue((prev) => [...prev, { text, type }]);
  };

  const onDrop = useCallback(
    (acceptedFiles) => {
      const validFiles = acceptedFiles.filter((file) => {
        if (!file.type.includes('video/')) {
          showMessage(`❌ ${file.name} no es un archivo de video`, 'danger');
          return false;
        }
        return true;
      });

      if (validFiles.length) {
        const previews = validFiles.map((file) => ({
          file,
          url: URL.createObjectURL(file),
          category: selectedCategory,
          clockPosition: selectedClockPosition
        }));

        setPreviewFiles(prev => [...prev, ...previews]); // Append new files
        showMessage(`✅ ${validFiles.length} archivos listos para subir`, 'success');
      }
    },
    [selectedCategory, selectedClockPosition] // Removed previewFiles from dependencies
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'video/*': ['.mp4', '.webm', '.ogg'],
    },
    multiple: true,
    disabled: loading,
  });

  const handleFileChange = (e) => {
    // This function might not be strictly necessary if using dropzone for all uploads
    // but kept for potential direct file input usage.
    const files = Array.from(e.target.files);
     const validFiles = files.filter((file) => {
        if (!file.type.includes('video/')) {
          showMessage(`❌ ${file.name} no es un archivo de video`, 'danger');
          return false;
        }
        return true;
      });

      if (validFiles.length) {
        const previews = validFiles.map((file) => ({
          file,
          url: URL.createObjectURL(file),
          category: selectedCategory,
          clockPosition: selectedClockPosition
        }));
        setPreviewFiles(prev => [...prev, ...previews]);
        showMessage(`✅ ${validFiles.length} archivos listos para subir`, 'success');
      }
  };

  const handleUpload = async () => {
    if (previewFiles.length === 0) {
      showMessage('⚠️ No hay archivos seleccionados para subir.', 'warning');
      return;
    }
    setLoading(true);
    try {
      const total = previewFiles.length;
      
      for (let i = 0; i < total; i++) {
        const previewFile = previewFiles[i];
        setCurrentFileIndex(i);
        setUploadProgress(Math.round(((i + 1) / total) * 100)); // Progress based on completed files
        
        await uploadVideo({
          file: previewFile.file,
          name: previewFile.file.name,
          category: previewFile.category,
          clockPosition: previewFile.clockPosition || selectedClockPosition
        });
      }
      
      showMessage('✅ Videos subidos exitosamente', 'success');
      const updatedVideos = await getVideos();
      setVideos(updatedVideos);
      
      setPreviewFiles([]);
      setUploadProgress(0);
      setCurrentFileIndex(0);
    } catch (error) {
      console.error('Error:', error);
      showMessage(`❌ Error al subir videos: ${error.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  const handleIntervalSave = async () => {
    try {
      const intervalMs = parseInt(interval) * 60000;
      await updateAutoChangeInterval(intervalMs);
      showMessage('✅ Intervalo actualizado correctamente', 'success');
    } catch (error) {
      console.error('Error al guardar intervalo:', error);
      showMessage('❌ Error al guardar intervalo.', 'danger');
    }
  };

  const fetchVideos = async () => {
    try {
      const videoList = await getVideos();
      setVideos(videoList);
    } catch (error) {
      console.error('Error fetching videos:', error);
      showMessage('❌ Error al cargar los videos.', 'danger');
    }
  };

  const handleDelete = async (videoId, filename) => {
    const result = await Swal.fire({
      title: '¿Estás seguro?',
      text: 'Esta acción eliminará el video permanentemente.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
    });

    if (!result.isConfirmed) return;

    try {
      await deleteVideo(videoId, filename);
      await fetchVideos();
      showMessage('✅ Video eliminado correctamente', 'success');
    } catch (error) {
      console.error('Error al eliminar video:', error);
      showMessage('❌ Error al eliminar el video', 'danger');
    }
  };

  const deleteAllVideos = async () => { // Assuming this function exists in videoService
    // Implementation for deleting all videos
    console.warn("deleteAllVideos function not implemented yet.");
    // Example:
    // for (const video of videos) {
    //   await deleteVideo(video.id, video.filename);
    // }
    // await fetchVideos();
    // showMessage('✅ Todos los videos han sido eliminados', 'success');
  };


  const handleDeleteAll = async () => {
    const result = await Swal.fire({
      title: '¿Eliminar todos los videos?',
      text: 'Esta acción no se puede deshacer.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar todos',
      cancelButtonText: 'Cancelar',
    });

    if (!result.isConfirmed) return;

    try {
      // This function needs to be implemented in videoService.js
      // await deleteAllVideosFirebase(); // Or iterate and delete one by one
      console.warn("deleteAllVideosFirebase function needs to be implemented in videoService.js");
      // For now, simulate deletion:
      setVideos([]); 
      showMessage('✅ Todos los videos han sido eliminados (simulado)', 'success');
    } catch (error) {
      console.error('Error al eliminar todos los videos:', error);
      showMessage('❌ Error al eliminar los videos.', 'danger');
    }
  };

  const handleCategoryChange = async (videoId, category) => {
    try {
      await updateVideoCategory(videoId, category);
      const updatedVideos = await getVideos();
      setVideos(updatedVideos);
      showMessage('✅ Categoría actualizada', 'success');
    } catch (error) {
      console.error('Error al actualizar categoría:', error);
      showMessage('❌ Error al actualizar la categoría.', 'danger');
    }
  };

  const handlePositionChange = async (videoId, position) => {
    try {
      await updateClockPosition(videoId, position);
      const updatedVideos = await getVideos();
      setVideos(updatedVideos);
      showMessage('✅ Posición del reloj actualizada', 'success');
    } catch (error) {
      console.error('Error al actualizar posición del reloj:', error);
      showMessage('❌ Error al actualizar la posición.', 'danger');
    }
  };
  
  const currentVideos = videos.slice(indexOfFirstItem, indexOfLastItem);
  // totalPages and paginationItems are calculated at the top of the component

  const generateThumbnail = (videoUrl) => {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.src = videoUrl;
      video.currentTime = 1; 
      
      video.addEventListener('loadeddata', () => {
        const canvas = document.createElement('canvas');
        canvas.width = 160; 
        canvas.height = 90; 
        
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL());
      });

      video.addEventListener('error', () => {
        console.error('Error loading video for thumbnail:', videoUrl);
        resolve(null);
      });
    });
  };

  const renderVideoList = () => {
    // currentVideos is already calculated based on pagination
    return currentVideos.map((video) => (
      <div key={video.id} className="video-item">
        <div className="video-thumbnail">
          <video
            className="video-preview"
            src={video.url}
            poster={video.thumbnail} // Assuming thumbnail URL is stored in video object
            muted
            playsInline
            onMouseEnter={(e) => e.target.play()}
            onMouseLeave={(e) => {
              e.target.pause();
              e.target.currentTime = 0;
            }}
          />
        </div>
        <div className="video-info">
          <h5>{video.name}</h5>
          {/* Video controls will be in the table now */}
        </div>
      </div>
    ));
  };

  const removePreviewFile = (indexToRemove) => {
    const fileToRemove = previewFiles[indexToRemove];
    if (fileToRemove && fileToRemove.url) {
      URL.revokeObjectURL(fileToRemove.url);
    }
    setPreviewFiles(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  const updatePreviewFile = (index, updates) => {
    setPreviewFiles(prev => prev.map((file, i) => 
      i === index ? { ...file, ...updates } : file
    ));
  };

  const renderPreviewCards = () => {
    return previewFiles.map((preview, index) => (
      <div key={index} className="col">
        <div className="card h-100">
          <div className="position-relative">
            <video 
              className="card-img-top" 
              style={{ height: '150px', objectFit: 'cover' }}
              src={preview.url}
              muted
              onMouseEnter={(e) => e.target.play()}
              onMouseLeave={(e) => e.target.pause()}
            />
            {!loading && (
              <button
                className="btn btn-sm btn-danger position-absolute top-0 end-0 m-2"
                onClick={(e) => {
                  e.stopPropagation();
                  removePreviewFile(index);
                }}
              >
                <FaTimes />
              </button>
            )}
          </div>
          <div className="card-body">
            <p className="card-text text-truncate" title={preview.file.name}>
              {preview.file.name}
            </p>
            <small className="text-muted d-block mb-2">
              {(preview.file.size / (1024 * 1024)).toFixed(2)} MB
            </small>

            <div className="mb-2">
              <label className="form-label small">Categoría:</label>
              <select
                className="form-select form-select-sm"
                value={preview.category}
                onChange={(e) => updatePreviewFile(index, { category: e.target.value })}
                disabled={loading}
              >
                {VIDEO_CATEGORIES.filter(cat => cat.id !== 'all').map(category => (
                  <option key={category.id} value={category.id}>
                    {category.icon} {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label small">Posición del Reloj:</label>
              <select
                className="form-select form-select-sm"
                value={preview.clockPosition}
                onChange={(e) => updatePreviewFile(index, { clockPosition: e.target.value })}
                disabled={loading}
              >
                {CLOCK_POSITIONS.map(position => (
                  <option key={position.id} value={position.id}>
                    {position.icon} {position.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    ));
  };

  const renderCategorySelector = () => (
    <select
      className="form-select"
      value={selectedCategory}
      onChange={(e) => setSelectedCategory(e.target.value)}
    >
      {VIDEO_CATEGORIES.filter(cat => cat.id !== 'all').map(category => (
        <option key={category.id} value={category.id}>
          {category.icon} {category.name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="centered-container">
      <div className="container mt-3">
        <h2 className="text-center">Mantenimiento de wallpapers</h2>
        <div className="d-flex justify-content-around mb-3">
          <div className="card w-100 border border-white" style={{ maxWidth: '900px' }}>
            {currentMessage && (
              <div className={`alert alert-${messageType}`} role="alert">
                {currentMessage}
              </div>
            )}
          </div>
        </div>
        {/* Subir video */}
        <div className="d-flex justify-content-around mb-3">
          <div className="card w-100" style={{ maxWidth: '900px' }}>
            <div className="card-header fw-bold">Subir Nuevos Videos</div>
            <div className="card-body">
              <div
                {...getRootProps()}
                className={`dropzone p-5 text-center border-3 border-dashed rounded-4 mb-4
                  ${isDragActive ? 'border-primary bg-light' : 'border-secondary'}
                  ${loading ? 'opacity-50' : 'hover:border-primary'}`}
                style={{
                  cursor: loading ? 'not-allowed' : 'pointer',
                  transition: 'all 0.3s ease'
                }}
              >
                <input {...getInputProps()} />
                <FaCloudUploadAlt size={48} className={isDragActive ? 'text-primary' : 'text-secondary'} />
                {isDragActive ? (
                  <div className="mt-3">
                    <h4 className="text-primary mb-0">¡Suelta los archivos aquí!</h4>
                    <p className="text-muted mb-0">Los archivos se cargarán automáticamente</p>
                  </div>
                ) : (
                  <div className="mt-3">
                    <h4 className="mb-2">Arrastra tus videos o haz clic aquí</h4>
                    <p className="text-muted mb-1">
                      <FaVideo className="me-1" />
                      Formatos soportados: MP4, WebM, OGG
                    </p>
                    <small className="text-danger">Máximo 300MB por archivo</small>
                  </div>
                )}
              </div>

              {previewFiles.length > 0 && (
                <div className="mb-4">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="mb-0">
                      Vista Previa ({previewFiles.length} {previewFiles.length === 1 ? 'archivo' : 'archivos'})
                    </h5>
                    {!loading && (
                      <button 
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => {
                          previewFiles.forEach(preview => URL.revokeObjectURL(preview.url));
                          setPreviewFiles([]);
                        }}
                      >
                        <FaTimes className="me-1" />
                        Limpiar selección
                      </button>
                    )}
                  </div>

                  <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4 mb-3">
                    {renderPreviewCards()}
                  </div>

                  {!loading && (
                    <div className="text-center">
                      <button 
                        className="btn btn-primary"
                        onClick={handleUpload}
                      >
                        <FaCloudUploadAlt className="me-2" />
                        Subir {previewFiles.length} {previewFiles.length === 1 ? 'video' : 'videos'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {loading && (
                <div className="upload-progress">
                  <div className="progress mb-2">
                    <div 
                      className="progress-bar" 
                      role="progressbar" 
                      style={{ width: `${uploadProgress}%` }}
                      aria-valuenow={uploadProgress} 
                      aria-valuemin="0" 
                      aria-valuemax="100"
                    >
                      {uploadProgress}%
                    </div>
                  </div>
                  <p className="text-center">
                    Subiendo video {currentFileIndex + 1} de {previewFiles.length}...
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Configuración de reproducción */}
        <div className="d-flex justify-content-around mb-3">
          <div className="card w-100" style={{ maxWidth: '900px' }}>
            <div className="card-header fw-bold">Configuración de Reproducción</div>
            <div className="card-body d-flex flex-column">
              <div className="input-group" style={{ maxWidth: '300px' }}>
                <input
                  type="number"
                  className="form-control"
                  min="1"
                  value={interval}
                  onChange={(e) => setInterval(e.target.value)}
                />
                <span className="input-group-text">minutos</span>
                <button className="btn btn-success" onClick={handleIntervalSave}>
                  Guardar
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Listado de videos */}
        <div className="d-flex justify-content-around mb-3">
          <div className="card w-100" style={{ maxWidth: '900px' }}>
            <div className="card-header d-flex justify-content-between align-items-center fw-bold">
              <span>Videos Subidos</span>
              <button
                className="btn btn-danger btn-sm"
                onClick={handleDeleteAll}
                disabled={videos.length === 0}
              >
                Eliminar todos los videos
              </button>
            </div>
            <div className="card-body">
              {videos.length === 0 ? (
                <p className="text-muted mt-2">No hay videos subidos.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-striped align-middle">
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: '120px' }}>Imagen</th>
                        <th scope="col">Video</th>
                        <th scope="col">Categoría</th>
                        <th scope="col">Posición del Reloj</th>
                        <th scope="col">Opciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentVideos.map((video) => (
                        <tr key={video.id}>
                          <td>
                            <video 
                              className="img-fluid rounded"
                              style={{ 
                                width: '120px', 
                                height: '68px', 
                                objectFit: 'cover' 
                              }}
                              src={video.url}
                              muted
                              onMouseOver={e => e.target.play()}
                              onMouseOut={e => {
                                e.target.pause();
                                e.target.currentTime = 0;
                              }}
                            />
                          </td>
                          <td style={{ textAlign: 'left' }}>{video.name}</td>
                          <td>
                            <select
                              className="form-select form-select-sm"
                              value={video.category || 'all'} // 'all' = sin clasificar
                              onChange={(e) => handleCategoryChange(video.id, e.target.value)}
                            >
                              <option value="all">🗂️ Sin categoría</option>
                              {VIDEO_CATEGORIES.filter(cat => cat.id !== 'all').map(category => (
                                <option key={category.id} value={category.id}>
                                  {category.icon} {category.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <select
                              className="form-select form-select-sm"
                              value={video.clockPosition || 'top-right'} // Default if undefined
                              onChange={(e) => handlePositionChange(video.id, e.target.value)}
                            >
                              {CLOCK_POSITIONS.map(position => (
                                <option key={position.id} value={position.id}>
                                  {position.icon} {position.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <button
                              className="btn btn-sm btn-outline-primary me-2"
                              title="Ver"
                              data-bs-toggle="modal"
                              data-bs-target="#videoModal"
                              onClick={() => setSelectedVideo(video)}
                            >
                              <i className="bi bi-eye"></i>
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              title="Eliminar"
                              onClick={() => handleDelete(video.id, video.filename)}
                            >
                              <i className="bi bi-trash"></i>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Pagination controls */}
            {totalPages > 1 && (
              <div className="card-footer">
                <nav aria-label="Page navigation" className="overflow-x-auto">
                  <ul className="pagination justify-content-center">
                    <li className={`page-item ${currentPage === 1 ? 'disabled' : ''}`}>
                      <button className="page-link" onClick={() => setCurrentPage(1)}>
                        <i className="bi bi-chevron-double-left"></i>
                      </button>
                    </li>
                    <li className={`page-item ${currentPage === 1 ? 'disabled' : ''}`}>
                      <button className="page-link" onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}>
                        <i className="bi bi-chevron-left"></i>
                      </button>
                    </li>
                    {paginationItems.map((item, index) => (
                      <li key={index} className={`page-item ${item === '...' ? 'disabled' : ''} ${currentPage === item ? 'active' : ''}`}>
                        {item === '...' ? (
                          <span className="page-link">...</span>
                        ) : (
                          <button className="page-link" onClick={() => setCurrentPage(item)}>
                            {item}
                          </button>
                        )}
                      </li>
                    ))}
                    <li className={`page-item ${currentPage === totalPages ? 'disabled' : ''}`}>
                      <button className="page-link" onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}>
                        <i className="bi bi-chevron-right"></i>
                      </button>
                    </li>
                    <li className={`page-item ${currentPage === totalPages ? 'disabled' : ''}`}>
                      <button className="page-link" onClick={() => setCurrentPage(totalPages)}>
                        <i className="bi bi-chevron-double-right"></i>
                      </button>
                    </li>
                  </ul>
                </nav>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal */}
      <div
        className="modal fade"
        id="videoModal"
        tabIndex="-1"
        aria-labelledby="videoModalLabel"
        aria-hidden="true"
      >
        <div className="modal-dialog modal-lg modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title" id="videoModalLabel">
                {selectedVideo?.name}
              </h5>
              <button
                type="button"
                className="btn-close"
                data-bs-dismiss="modal"
                aria-label="Cerrar"
              ></button>
            </div>
            <div className="modal-body text-center">
              {selectedVideo ? (
                <video
                  key={selectedVideo.url} // Add key for re-rendering when video changes
                  controls
                  autoPlay // Autoplay when modal opens
                  style={{ width: '100%', borderRadius: '8px' }}
                >
                  <source src={selectedVideo.url} type="video/mp4" />
                  Tu navegador no soporta la reproducción de video.
                </video>
              ) : (
                <p>Cargando video...</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Admin;
