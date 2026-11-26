/**
 * GeoBitácora — Módulo de APIs físicas del dispositivo:
 * 1. Geolocalización (navigator.geolocation)
 * 2. Cámara (navigator.mediaDevices.getUserMedia + compresión en Canvas + fallback file input)
 * 3. Vibración háptica (navigator.vibrate)
 */

window.GeoHardware = (() => {
  let mediaStream = null;
  let capturedPhotoDataUrl = null;

  function vibrate(pattern = [80, 40, 80]) {
    if ('vibrate' in navigator) {
      try {
        return navigator.vibrate(pattern);
      } catch {
        return false;
      }
    }
    return false;
  }

  function getCurrentPosition() {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('Tu navegador no soporta la API de Geolocalización.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          vibrate([60]);
          resolve({
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
            accuracy: Number(pos.coords.accuracy.toFixed(1))
          });
        },
        (err) => {
          const messages = {
            1: 'Permiso de ubicación denegado por el usuario.',
            2: 'No fue posible determinar la ubicación GPS.',
            3: 'Tiempo de espera agotado al obtener coordenadas.'
          };
          reject(new Error(messages[err.code] || 'Error obteniendo geolocalización.'));
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }
      );
    });
  }

  async function startCamera(videoEl) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Tu navegador no soporta acceso directo a la cámara (usa "Subir / Capturar").');
    }

    stopCamera();

    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
    } catch {
      mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }

    videoEl.srcObject = mediaStream;
    await videoEl.play();
    return mediaStream;
  }

  function stopCamera(videoEl) {
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
      mediaStream = null;
    }
    if (videoEl) {
      videoEl.srcObject = null;
    }
  }

  function compressImageToDataUrl(source, sourceWidth, sourceHeight, canvasEl) {
    const maxDim = 960;
    let width = sourceWidth;
    let height = sourceHeight;

    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    canvasEl.width = width;
    canvasEl.height = height;
    const ctx = canvasEl.getContext('2d');
    ctx.drawImage(source, 0, 0, width, height);
    return canvasEl.toDataURL('image/jpeg', 0.78);
  }

  function captureFromVideo(videoEl, canvasEl) {
    if (!videoEl.videoWidth || !videoEl.videoHeight) {
      throw new Error('La cámara aún no está lista para capturar.');
    }
    capturedPhotoDataUrl = compressImageToDataUrl(
      videoEl,
      videoEl.videoWidth,
      videoEl.videoHeight,
      canvasEl
    );
    vibrate([70, 30, 70]);
    return capturedPhotoDataUrl;
  }

  function loadFromFile(file, canvasEl) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Selecciona un archivo de imagen válido.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          capturedPhotoDataUrl = compressImageToDataUrl(img, img.width, img.height, canvasEl);
          vibrate([50]);
          resolve(capturedPhotoDataUrl);
        };
        img.onerror = () => reject(new Error('No se pudo procesar la imagen seleccionada.'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Error leyendo el archivo seleccionado.'));
      reader.readAsDataURL(file);
    });
  }

  function getPhotoData() {
    return capturedPhotoDataUrl;
  }

  function clearPhotoData() {
    capturedPhotoDataUrl = null;
  }

  return {
    vibrate,
    getCurrentPosition,
    startCamera,
    stopCamera,
    captureFromVideo,
    loadFromFile,
    getPhotoData,
    clearPhotoData
  };
})();
