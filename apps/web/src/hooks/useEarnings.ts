import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { DailyEarningsResponse, TransactionItem } from "@/lib/types";

export function useEarningsDaily(days = 30) {
  return useQuery({
    queryKey: ["earnings-daily", days],
    queryFn: async () => (await apiRequest<DailyEarningsResponse>(`/earnings/daily?days=${days}`)).data!,
  });
}

export function useEarningsHistory(params: { page?: number; limit?: number; type?: string } = {}) {
  const page = params.page ?? 1;
  const limit = params.limit ?? 50;
  const type = params.type ?? "";
  return useQuery({
    queryKey: ["earnings-history", page, limit, type],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (type) qs.set("type", type);
      const res = await apiRequest<TransactionItem[]>(`/earnings/history?${qs.toString()}`);
      return { items: res.data ?? [], meta: res.meta };
    },
  });
}
