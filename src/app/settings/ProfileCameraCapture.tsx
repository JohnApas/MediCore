import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const CAPTURE_MAX_SIZE = 720;

export class CameraStartError extends Error {}

export async function startCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraStartError(
      window.isSecureContext
        ? "This browser cannot open a camera"
        : "Camera access needs a secure (HTTPS) connection",
    );
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  } catch (error) {
    const name = (error as { name?: string } | null)?.name ?? "";
    switch (name) {
      case "NotFoundError":
      case "DevicesNotFoundError":
      case "OverconstrainedError":
        throw new CameraStartError("No camera detected");
      case "NotAllowedError":
      case "PermissionDeniedError":
      case "SecurityError":
        throw new CameraStartError("Camera access was blocked. Allow camera access in your browser and try again.");
      case "NotReadableError":
      case "TrackStartError":
      case "AbortError":
        throw new CameraStartError("The camera could not start. It may be in use by another app.");
      default:
        throw new CameraStartError("Could not start the camera");
    }
  }
}

export function stopCamera(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

function captureFrame(video: HTMLVideoElement, mirrored: boolean): Promise<File> {
  const side = Math.min(video.videoWidth, video.videoHeight);
  const size = Math.min(side, CAPTURE_MAX_SIZE);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context || side === 0) return Promise.reject(new Error("Could not capture the photo"));
  if (mirrored) {
    context.translate(size, 0);
    context.scale(-1, 1);
  }
  context.drawImage(
    video,
    (video.videoWidth - side) / 2,
    (video.videoHeight - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Could not capture the photo"));
        else resolve(new File([blob], "camera-photo.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.9,
    );
  });
}

const secondaryClass = "bg-medicore-navy hover:bg-medicore-navy/85";

export function ProfileCameraCapture({
  stream,
  saving,
  onBack,
  onRetake,
  onSave,
  onDisconnect,
}: {
  stream: MediaStream;
  saving: boolean;
  onBack: () => void;
  onRetake: () => void;
  onSave: (file: File) => void;
  onDisconnect: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [shot, setShot] = useState<{ file: File; url: string } | null>(null);
  const disconnectRef = useRef(onDisconnect);
  disconnectRef.current = () => {
    if (!shot) onDisconnect();
  };

  const mirrored = stream.getVideoTracks()[0]?.getSettings().facingMode !== "environment";

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    const handleEnded = () => disconnectRef.current();
    const tracks = stream.getVideoTracks();
    tracks.forEach((track) => track.addEventListener("ended", handleEnded));
    return () => {
      tracks.forEach((track) => track.removeEventListener("ended", handleEnded));
      video.srcObject = null;
    };
  }, [stream]);

  useEffect(() => {
    if (!shot) return;
    return () => URL.revokeObjectURL(shot.url);
  }, [shot]);

  async function capture() {
    const video = videoRef.current;
    if (!video) return;
    setCapturing(true);
    setCaptureError(null);
    try {
      const file = await captureFrame(video, mirrored);
      setShot({ file, url: URL.createObjectURL(file) });
    } catch {
      setCaptureError("Could not capture the photo");
    } finally {
      setCapturing(false);
    }
  }

  function retake() {
    onRetake();
    if (!stream.getVideoTracks().some((track) => track.readyState === "live")) {
      onDisconnect();
      return;
    }
    setShot(null);
  }

  return (
    <div className="space-y-6">
      <div className="relative mx-auto aspect-square w-full max-w-72 overflow-hidden rounded-full bg-medicore-navy ring-4 ring-medicore-teal ring-offset-4 ring-offset-background">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          aria-label="Camera preview"
          onLoadedData={() => setReady(true)}
          className={cn("size-full object-cover", mirrored && "-scale-x-100", shot && "invisible")}
        />
        {shot && (
          <img src={shot.url} alt="Captured photo" className="absolute inset-0 size-full object-cover" />
        )}
        {!ready && !shot && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-medicore-white">
            Starting camera…
          </p>
        )}
      </div>
      <p className="text-center text-sm text-muted-foreground">
        {shot ? "Save this photo or retake it." : "Position your face inside the circle."}
      </p>
      {captureError && (
        <p role="alert" className="text-sm text-medicore-blue">
          {captureError}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {shot ? (
          <>
            <Button type="button" className={cn("h-12 rounded-xl", secondaryClass)} disabled={saving} onClick={retake}>
              <RotateCcw aria-hidden />
              Retake
            </Button>
            <Button type="button" className="h-12 rounded-xl" disabled={saving} onClick={() => onSave(shot.file)}>
              Save
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              className={cn("h-12 rounded-xl", secondaryClass)}
              disabled={capturing}
              onClick={onBack}
            >
              <ArrowLeft aria-hidden />
              Back
            </Button>
            <Button type="button" className="h-12 rounded-xl" disabled={!ready || capturing} onClick={capture}>
              <Camera aria-hidden />
              Capture
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
