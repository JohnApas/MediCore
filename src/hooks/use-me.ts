import { useQuery } from "@tanstack/react-query";
import type { MeResponse } from "@/types/auth";
import { apiRequest } from "@/utilities/api-client";

export function useMe() {
  return useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiRequest<MeResponse>("/api/v1/auth/me"),
    retry: false,
  });
}