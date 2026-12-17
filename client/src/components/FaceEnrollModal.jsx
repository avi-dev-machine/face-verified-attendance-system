import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Camera,
  CheckCircle,
  CircleNotch,
  Scan,
  UploadSimple,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import axiosClient from '../api/axiosClient';
import {
  compressImageToAvatar,
  extractFaceDescriptorFromImage,
  extractFaceDescriptorFromVideo,
  loadFaceModels,
} from '../utils/faceId';

export default function FaceEnrollModal({ isOpen, onClose, onSuccess }) {
  const [mode, setMode] = useState('upload');
  const [previewUrl, setPreviewUrl] = useState('');
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [done, setDone] = useState(false);

  const imgRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setPreviewUrl('');
      setError('');
      setStatusText('');
      setDone(false);
      setProcessing(false);
      return;
    }
    loadFaceModels().catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || mode !== 'camera') {
      stopCamera();
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setError('');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        setError(
          'Camera unavailable or permission denied. Switch to Upload Photo.'
        );
      }
    })();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, mode]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Select a valid JPG, PNG, or WebP image.');
      return;
    }
    setError('');
    setDone(false);
    const reader = new FileReader();
    reader.onload = () => setPreviewUrl(reader.result);
    reader.readAsDataURL(file);
  };

  const handleEnroll = async () => {
    setError('');
    setProcessing(true);
    try {
      setStatusText('Loading face recognition models...');
      await loadFaceModels();

      let descriptor;
      let avatarDataUrl;

      if (mode === 'upload') {
        if (!previewUrl || !imgRef.current) {
          throw new Error('Select a clear front-facing photo first.');
        }
        setStatusText('Extracting 128-point face vector...');
        descriptor = await extractFaceDescriptorFromImage(imgRef.current);
        avatarDataUrl = compressImageToAvatar(imgRef.current, 256);
      } else {
        if (!videoRef.current || videoRef.current.readyState < 2) {
          throw new Error('Camera is initializing. Try again in a moment.');
        }
        setStatusText('Analyzing camera frame...');
        descriptor = await extractFaceDescriptorFromVideo(videoRef.current);
        avatarDataUrl = compressImageToAvatar(videoRef.current, 256);
      }

      setStatusText('Saving biometric profile...');
      const { data } = await axiosClient.post('/auth/enroll-face', {
        faceDescriptor: descriptor,
        profilePhoto: avatarDataUrl,
      });

      setDone(true);
      setStatusText('Face ID saved.');
      stopCamera();
      setTimeout(() => {
        onSuccess(data.user);
        onClose();
      }, 900);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.message ||
          'Enrollment failed. Try again with clearer lighting.'
      );
      setStatusText('');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 t-modal-backdrop backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="neo-card w-full max-w-lg p-6"
          >
            <div className="flex items-start justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <div className="neo-inset p-2.5 rounded-xl t-icon">
                  <Scan size={22} weight="light" />
                </div>
                <div>
                  <h3 className="text-base font-semibold t-heading">
                    Face ID Enrollment
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Upload a front-facing photo or capture directly from camera
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                disabled={processing}
                className="neo-btn p-1.5 rounded-lg text-zinc-400"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('upload');
                  setError('');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all ${
                  mode === 'upload' ? 'neo-btn-white' : 'neo-btn text-zinc-400'
                }`}
              >
                <UploadSimple size={15} weight="bold" />
                Upload Photo
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('camera');
                  setError('');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all ${
                  mode === 'camera' ? 'neo-btn-white' : 'neo-btn text-zinc-400'
                }`}
              >
                <Camera size={15} weight="bold" />
                Use Camera
              </button>
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2 p-3 rounded-xl t-alert-red text-xs">
                <WarningCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="neo-inset rounded-xl overflow-hidden relative h-64 flex items-center justify-center mb-5">
              {mode === 'upload' ? (
                previewUrl ? (
                  <img
                    ref={imgRef}
                    src={previewUrl}
                    alt="Face preview"
                    className="h-full w-full object-contain bg-black/50"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-2 p-6 t-muted hover:opacity-90 transition-opacity"
                  >
                    <div className="neo-card-sm p-3.5 rounded-xl">
                      <UploadSimple size={24} weight="light" className="t-icon" />
                    </div>
                    <span className="text-sm font-medium t-heading">
                      Choose photo
                    </span>
                    <span className="text-xs text-zinc-500">
                      JPG or PNG · Single face, neutral lighting
                    </span>
                  </button>
                )
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-cover scale-x-[-1]"
                />
              )}

              {done && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute inset-0 bg-emerald-950/90 backdrop-blur-xs flex flex-col items-center justify-center text-emerald-300 gap-2"
                >
                  <CheckCircle size={44} weight="fill" />
                  <p className="text-sm font-semibold text-white">Face ID Enrolled</p>
                </motion.div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {statusText && !done && (
              <div className="mb-4 flex items-center justify-center gap-2 text-xs font-mono text-zinc-400">
                <CircleNotch size={14} className="animate-spin t-icon" />
                <span>{statusText}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              {mode === 'upload' && previewUrl ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={processing}
                  className="neo-btn px-3.5 py-2 rounded-lg text-xs font-medium"
                >
                  Replace
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={processing}
                  className="neo-btn px-4 py-2 rounded-lg text-xs font-medium text-zinc-400"
                >
                  Cancel
                </button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={handleEnroll}
                  disabled={processing || done || (mode === 'upload' && !previewUrl)}
                  className="neo-btn-white px-5 py-2 rounded-lg text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5"
                >
                  <Scan size={15} weight="bold" />
                  {processing ? 'Processing...' : 'Save Face ID'}
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
