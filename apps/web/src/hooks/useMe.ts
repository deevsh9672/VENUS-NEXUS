import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { UserProfile } from "@/lib/types";
import { useAuthStore } from "@/store/auth.store";

export function useMe() {
  const setSession = useAuthStore((s) => s.setSession);
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const res = await apiRequest<UserProfile>("/me", { skipAuthRefresh: false });
      if (res.data) setSession(res.data);
      return res.data!;
    },
    staleTime: 30_000,
    retry: false,
  });
}
