import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { PackageItem } from "@/lib/types";

export function usePackages() {
  return useQuery({
    queryKey: ["packages"],
    queryFn: async () => (await apiRequest<PackageItem[]>("/packages", { skipAuthRefresh: true })).data ?? [],
    staleTime: 60_000,
  });
}
