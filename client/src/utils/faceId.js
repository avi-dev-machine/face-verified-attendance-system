import * as faceapi from '@vladmandic/face-api';

let modelsLoadedPromise = null;

export async function loadFaceModels() {
  if (!modelsLoadedPromise) {
    modelsLoadedPromise = (async () => {
      const MODEL_URL = '/models';
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      return true;
    })().catch((err) => {
      modelsLoadedPromise = null;
      throw err;
    });
  }
  return modelsLoadedPromise;
}

const detectorOptions = new faceapi.TinyFaceDetectorOptions({
  inputSize: 416,
  scoreThreshold: 0.45,
});

export async function extractFaceDescriptorFromImage(imageEl) {
  await loadFaceModels();
  const detections = await faceapi
    .detectAllFaces(imageEl, detectorOptions)
    .withFaceLandmarks(true)
    .withFaceDescriptors();

  if (!detections || detections.length === 0) {
    throw new Error(
      'No face detected. Please use a clear, well-lit front-facing photo.'
    );
  }
  if (detections.length > 1) {
    throw new Error(
      'Multiple faces detected. Please upload a photo containing only your face.'
    );
  }

  return Array.from(detections[0].descriptor);
}

export async function extractFaceDescriptorFromVideo(videoEl) {
  await loadFaceModels();
  const detection = await faceapi
    .detectSingleFace(videoEl, detectorOptions)
    .withFaceLandmarks(true)
    .withFaceDescriptor();

  if (!detection) {
    throw new Error(
      'No face detected in camera frame. Center your face in good lighting and try again.'
    );
  }

  return Array.from(detection.descriptor);
}

export function compressImageToAvatar(sourceEl, maxSize = 256) {
  const width = sourceEl.videoWidth || sourceEl.naturalWidth || sourceEl.width;
  const height =
    sourceEl.videoHeight || sourceEl.naturalHeight || sourceEl.height;

  const scale = Math.min(1, maxSize / Math.max(width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(sourceEl, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', 0.8);
}
