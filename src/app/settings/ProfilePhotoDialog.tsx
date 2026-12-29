import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Plus } from "lucide-react";
import { ModalDialog } from "@/components/molecules/modal-dialog";
import { ProfileAvatar } from "@/components/molecules/profile-avatar";
import { Button } from "@/components/ui/button";
import type { MeResponse } from "@/types/auth";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { PROFILE_PHOTO_ACCEPT, profilePhotoClientError } from "@/utilities/profile-avatar";
import { CameraStartError, ProfileCameraCapture, startCamera, stopCamera } from "./ProfileCameraCapture";

export function ProfilePhotoDialog({
  me,
  onClose,
}: {
  me: MeResponse;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const uploadRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [startingCamera, setStartingCamera] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCamera(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  async function refreshProfile() {
    await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    await queryClient.invalidateQueries({ queryKey: ["profile-activity"] });
  }

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const clientError = profilePhotoClientError(file);
      if (clientError) throw new ApiClientError(400, "validation", clientError);
      const form = new FormData();
      form.append("photo", file);
      return apiRequest<{ hasProfilePhoto: boolean; profilePhotoVersion: string | null }>(
        "/api/v1/auth/me/photo",
        { method: "POST", body: form },
      );
    },
    onSuccess: async () => {
      await refreshProfile();
      onClose();
    },
  });

  const remove = useMutation({
    mutationFn: () =>
      apiRequest<{ hasProfilePhoto: boolean; profilePhotoVersion: string | null }>("/api/v1/auth/me/photo", {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await refreshProfile();
      onClose();
    },
  });

  function takeFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    upload.mutate(file);
  }

  async function openCamera() {
    setError(null);
    upload.reset();
    remove.reset();
    setStartingCamera(true);
    try {
      const next = await startCamera();
      if (!mountedRef.current) {
        stopCamera(next);
        return;
      }
      streamRef.current = next;
      setStream(next);
    } catch (cameraError) {
      setError(cameraError instanceof CameraStartError ? cameraError.message : "Could not start the camera");
    } finally {
      setStartingCamera(false);
    }
  }

  function closeCamera(message: string | null = null) {
    stopCamera(streamRef.current);
    streamRef.current = null;
    setStream(null);
    upload.reset();
    setError(message);
  }

  const pending = upload.isPending || remove.isPending;
  const mutationError =
    upload.error instanceof ApiClientError
      ? upload.error.message
      : remove.error instanceof ApiClientError
        ? remove.error.message
        : upload.error || remove.error
          ? "Could not update the photo"
          : null;

  return (
    <ModalDialog title="Profile picture" onClose={onClose} showCloseButton dismissible={!pending}>
      <div className="space-y-6">
        {stream ? (
          <ProfileCameraCapture
            stream={stream}
            saving={pending}
            onBack={() => closeCamera()}
            onRetake={() => upload.reset()}
            onSave={takeFile}
            onDisconnect={() => closeCamera("The camera was disconnected")}
          />
        ) : (
          <>
            <div className="flex justify-center">
              <ProfileAvatar key={me.user.profilePhotoVersion ?? "none"} me={me} sizeClassName="size-40" />
            </div>
            <input
              ref={uploadRef}
              type="file"
              accept={PROFILE_PHOTO_ACCEPT}
              className="sr-only"
              onChange={(event) => {
                takeFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <div className="space-y-3">
              <Button
                type="button"
                className="h-12 w-full justify-start rounded-xl px-4"
                disabled={pending || startingCamera}
                onClick={() => uploadRef.current?.click()}
              >
                <Plus className="size-5" aria-hidden />
                Upload new photo
              </Button>
              <Button
                type="button"
                className="h-12 w-full justify-start rounded-xl bg-medicore-navy px-4 hover:bg-medicore-navy/85"
                disabled={pending || startingCamera}
                onClick={openCamera}
              >
                <Camera className="size-5" aria-hidden />
                {startingCamera ? "Opening camera…" : "Take a photo"}
              </Button>
              {me.user.hasProfilePhoto && (
                <Button
                  type="button"
                  variant="destructive"
                  className="h-12 w-full rounded-xl"
                  disabled={pending || startingCamera}
                  onClick={() => {
                    setError(null);
                    remove.mutate();
                  }}
                >
                  Remove photo
                </Button>
              )}
            </div>
          </>
        )}
        {(error || mutationError) && (
          <p role="alert" className="text-sm text-medicore-blue">
            {error ?? mutationError}
          </p>
        )}
        {pending && <p className="text-sm text-muted-foreground">Saving…</p>}
      </div>
    </ModalDialog>
  );
}
