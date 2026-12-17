import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle,
  CircleNotch,
  Scan,
  ShieldCheck,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import axiosClient from '../api/axiosClient';
import {
  extractFaceDescriptorFromVideo,
  loadFaceModels,
} from '../utils/faceId';

export default function FaceCheckInModal({
  isOpen,
  notes,
  onClose,
  onSuccess,
}) {
  const [cameraReady, setCameraReady] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [statusText, setStatusText] = useState('Initializing camera...');
  const [error, setError] = useState('');
  const [verifiedInfo, setVerifiedInfo] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setError('');
      setVerifiedInfo(null);
      setScanning(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setError('');
        setStatusText('Loading scanner...');
        await loadFaceModels();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraReady(true);
          setStatusText('Position your face inside the frame');
        }
      } catch {
        setError(
          'Webcam access denied. Enable camera permissions to complete biometric check-in.'
        );
        setStatusText('');
      }
    })();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen]);

  const handleScanAndVerify = async () => {
    if (!videoRef.current || videoRef.current.readyState < 2) return;
    setError('');
    setScanning(true);
    setStatusText('Verifying face embedding...');

    try {
      const liveDescriptor = await extractFaceDescriptorFromVideo(
        videoRef.current
      );

      const { data } = await axiosClient.post('/attendance/check-in', {
        notes: notes || '',
        faceDescriptor: liveDescriptor,
      });

      setVerifiedInfo({
        confidence: data.faceVerification?.confidence ?? 95,
        message: data.message,
      });
      stopCamera();

      setTimeout(() => {
        onSuccess(data);
        onClose();
      }, 1000);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.message ||
          'Verification failed. Adjust lighting and retry.'
      );
      setStatusText('Position your face in even lighting and retry');
    } finally {
      setScanning(false);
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
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="neo-inset p-2.5 rounded-xl text-emerald-400">
                  <Scan size={22} weight="light" />
                </div>
                <div>
                  <h3 className="text-base font-semibold t-heading">
                    Biometric Check-In
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Live verification against enrolled profile
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                disabled={scanning}
                className="neo-btn p-1.5 rounded-lg text-zinc-400"
              >
                <X size={16} />
              </button>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: [0, -5, 5, -3, 3, 0] }}
                transition={{ duration: 0.32 }}
                className="mb-4 flex items-start gap-2 p-3 rounded-xl t-alert-red text-xs"
              >
                <WarningCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </motion.div>
            )}

            <div className="neo-inset rounded-xl overflow-hidden relative h-72 bg-black flex items-center justify-center mb-4">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="h-full w-full object-cover scale-x-[-1]"
              />

              {cameraReady && !verifiedInfo && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative h-48 w-44 rounded-2xl border border-white/35">
                    <motion.div
                      animate={{ y: [6, 178, 6] }}
                      transition={{
                        duration: scanning ? 0.85 : 2.6,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="h-px w-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399]"
                    />
                  </div>
                </div>
              )}

              {verifiedInfo && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute inset-0 bg-emerald-950/90 backdrop-blur-xs flex flex-col items-center justify-center text-center px-6 gap-2"
                >
                  <CheckCircle size={48} weight="fill" className="text-emerald-400" />
                  <p className="text-lg font-semibold text-white">Verified</p>
                  <p className="text-xs font-mono text-emerald-300">
                    {verifiedInfo.confidence}% match · Checked in
                  </p>
                </motion.div>
              )}
            </div>

            {statusText && !verifiedInfo && (
              <div className="mb-4 flex items-center justify-center gap-2 text-xs font-mono text-zinc-400">
                {scanning && (
                  <CircleNotch size={14} className="animate-spin text-emerald-400" />
                )}
                <span>{statusText}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={scanning}
                className="neo-btn px-4 py-2 rounded-lg text-xs font-medium text-zinc-400"
              >
                Cancel
              </button>
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={handleScanAndVerify}
                disabled={!cameraReady || scanning || Boolean(verifiedInfo)}
                className="neo-btn-green px-5 py-2 rounded-lg text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <ShieldCheck size={15} weight="bold" />
                {scanning ? 'Verifying...' : 'Scan & Check In'}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
