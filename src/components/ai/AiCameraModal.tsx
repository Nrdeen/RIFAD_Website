import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RefreshCw, X } from 'lucide-react';

interface AiCameraModalProps {
  open: boolean;
  isEn: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
  onFallbackFilePicker?: () => void;
}

export function AiCameraModal({
  open,
  isEn,
  onClose,
  onCapture,
  onFallbackFilePicker,
}: AiCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          isEn
            ? 'Live camera preview is unavailable here. Use the photo picker instead.'
            : 'معاينة الكاميرا المباشرة غير متاحة هنا. يمكنك اختيار صورة من الجهاز.'
        );
        return;
      }

      setStarting(true);
      setError(null);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setError(
            isEn
              ? 'Camera access denied or unavailable. Please choose a photo from your device.'
              : 'تعذر الوصول إلى الكاميرا أو تم رفض الإذن. يمكنك رفع صورة من الجهاز.'
          );
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, facingMode, isEn]);

  if (!open) return null;

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera-capture-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        onCapture(file);
        onClose();
      },
      'image/jpeg',
      0.9
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Take photo' : 'التقاط صورة بالكاميرا'}
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#3E2E1E] bg-[#16100A] text-[#F5EFE4] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#3E2E1E]">
          <span className="font-display text-sm font-bold flex items-center gap-2">
            <Camera size={16} className="text-[#C79A54]" aria-hidden="true" />
            <span>{isEn ? 'Take Photo' : 'التقاط صورة'}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close camera' : 'إغلاق الكاميرا'}
            className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="relative aspect-[4/3] bg-black flex items-center justify-center overflow-hidden">
          {error ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-xs text-[#E8DFD1] leading-relaxed">{error}</p>
              {onFallbackFilePicker && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onFallbackFilePicker();
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C79A54] text-[#1A140D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus size={14} aria-hidden="true" />
                  <span>{isEn ? 'Choose photo instead' : 'اختيار صورة من الجهاز'}</span>
                </button>
              )}
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="w-full h-full object-cover"
              />
              {starting && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs">
                  {isEn ? 'Starting camera...' : 'جاري تشغيل الكاميرا...'}
                </div>
              )}
            </>
          )}
        </div>

        {!error && (
          <div className="px-4 py-3 flex items-center justify-between gap-3 border-t border-[#3E2E1E]">
            <button
              type="button"
              onClick={() =>
                setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
              }
              className="min-h-[40px] px-3 py-2 rounded-xl border border-[#3E2E1E] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-white/5 cursor-pointer"
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>{isEn ? 'Switch' : 'تبديل الكاميرا'}</span>
            </button>

            <button
              type="button"
              disabled={starting}
              onClick={handleCapturePhoto}
              className="min-h-[42px] px-5 py-2 rounded-full bg-[#C79A54] hover:bg-[#D4AA68] text-[#1A140D] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Camera size={15} aria-hidden="true" />
              <span>{isEn ? 'Capture' : 'التقاط'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
