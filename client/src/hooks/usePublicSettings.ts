import { useQuery } from "@tanstack/react-query";
import { settingsService } from "../services/settings.service";

export function usePublicSettings() {
  return useQuery({
    queryKey: ["settings", "public"],
    queryFn: () => settingsService.publicSettings().then((r) => r.data),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
  });
}
