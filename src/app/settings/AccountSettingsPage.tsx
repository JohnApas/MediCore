import { useRef, useState, type DragEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/hooks/use-me";
import { ProfileAvatar } from "@/components/molecules/profile-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { GENDERS } from "@/utilities/constants/genders";
import { MONTHS } from "@/utilities/birthday";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { profileDisplayName, profilePhotoClientError } from "@/utilities/profile-avatar";
import { ProfileEditModal } from "./ProfileEditModal";
import { ProfileLogTrailButton, ProfileLogTrailCard } from "./ProfileLogTrailCard";
import { ProfilePhotoDialog } from "./ProfilePhotoDialog";

function dash(value: string | null | undefined) {
  return value?.trim() ? value : "—";
}

function formatBirthday(iso: string | null) {
  const match = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "—";
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return iso;
  return `${month} ${Number(match[3])}, ${match[1]}`;
}

function formatGender(value: string | null) {
  return GENDERS.find((gender) => gender.value === value)?.label ?? "—";
}

export function AccountSettingsPage() {
  const { data: me, isLoading } = useMe();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);
  const dragCount = useRef(0);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const clientError = profilePhotoClientError(file);
      if (clientError) throw new ApiClientError(400, "validation", clientError);
      const form = new FormData();
      form.append("photo", file);
      return apiRequest<{ hasProfilePhoto: boolean }>("/api/v1/auth/me/photo", {
        method: "POST",
        body: form,
      });
    },
    onSuccess: async () => {
      setDropError(null);
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      await queryClient.invalidateQueries({ queryKey: ["profile-activity"] });
    },
    onError: (error) => {
      setDropError(error instanceof ApiClientError ? error.message : "Could not save the photo");
    },
  });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  if (!me) return null;

  const license = me.user.doctorProfile?.licenseNumber ?? me.user.licenseNumber;
  const displayName = profileDisplayName(
    me.user.person.firstName,
    me.user.person.middleName,
    me.user.person.lastName,
  );

  function handleDragEnter(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    dragCount.current += 1;
    setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    dragCount.current -= 1;
    if (dragCount.current <= 0) {
      dragCount.current = 0;
      setDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    dragCount.current = 0;
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) upload.mutate(file);
  }

  const profileCard = (
    <Card>
      <CardHeader className="flex flex-row items-center justify-end space-y-0">
        <Button type="button" size="sm" onClick={() => setEditing(true)}>
          Edit
        </Button>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="flex flex-col items-center text-center">
          <button
            type="button"
            className={cn(
              "group relative cursor-pointer overflow-hidden rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-medicore-cyan",
              dragging && "ring-2 ring-medicore-teal",
            )}
            aria-label="Change profile image"
            onClick={() => setPhotoOpen(true)}
            onDragEnter={handleDragEnter}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <ProfileAvatar key={me.user.profilePhotoVersion ?? "none"} me={me} sizeClassName="size-28" />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-medicore-navy/70 px-3 text-center text-xs font-semibold text-medicore-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              Change profile image
            </span>
          </button>
          <p className="mt-3 text-lg font-bold text-medicore-navy">{displayName}</p>
          {(dropError || upload.isPending) && (
            <p className={cn("mt-2 text-sm", dropError ? "text-medicore-blue" : "text-muted-foreground")}>
              {dropError ?? "Saving photo…"}
            </p>
          )}
        </div>
        <p>
          <span className="text-muted-foreground">Email</span>
          <br />
          {me.user.email}
        </p>
        <p>
          <span className="text-muted-foreground">Birthday</span>
          <br />
          {formatBirthday(me.user.person.dateOfBirth)}
        </p>
        <p>
          <span className="text-muted-foreground">Gender</span>
          <br />
          {formatGender(me.user.person.gender)}
        </p>
        <p>
          <span className="text-muted-foreground">License</span>
          <br />
          {dash(license)}
        </p>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Account</h1>
        <ProfileLogTrailButton className="md:hidden" />
      </div>

      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_20rem] lg:grid-cols-2">
        {profileCard}
        <div className="min-w-0 space-y-6 max-md:hidden md:sticky md:top-20 lg:static">
          <ProfileLogTrailCard
            className="max-md:hidden"
            listClassName="md:max-h-[min(28rem,calc(100dvh-16rem))] lg:max-h-[28rem]"
          />
        </div>
      </div>

      {editing && <ProfileEditModal me={me} onClose={() => setEditing(false)} />}
      {photoOpen && <ProfilePhotoDialog me={me} onClose={() => setPhotoOpen(false)} />}
    </div>
  );
}
