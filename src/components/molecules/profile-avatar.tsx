import { useState } from "react";
import { cn } from "@/lib/utils";
import type { MeResponse } from "@/types/auth";
import { profileInitials, profileInitialsFill, profilePhotoUrl } from "@/utilities/profile-avatar";

type ProfileAvatarProps = {
  me: MeResponse;
  sizeClassName: string;
  className?: string;
};

export function ProfileAvatar({ me, sizeClassName, className }: ProfileAvatarProps) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const showPhoto = me.user.hasProfilePhoto && !photoFailed;
  const initials = profileInitials(me.user.person.firstName, me.user.person.lastName);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full text-medicore-white",
        sizeClassName,
        className,
      )}
      style={showPhoto ? undefined : { backgroundColor: profileInitialsFill(me.user.id) }}
      aria-hidden
    >
      {showPhoto ? (
        <img
          src={profilePhotoUrl(me.user.profilePhotoVersion)}
          alt=""
          className="size-full object-cover"
          onError={() => setPhotoFailed(true)}
        />
      ) : (
        <span
          className={cn(
            "font-semibold",
            sizeClassName.includes("size-40") ? "text-5xl" : sizeClassName.includes("size-28") ? "text-3xl" : "text-sm",
          )}
        >
          {initials}
        </span>
      )}
    </span>
  );
}
