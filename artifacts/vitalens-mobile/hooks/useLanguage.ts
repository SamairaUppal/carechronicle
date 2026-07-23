import { useQuery } from "@tanstack/react-query";
import { apiJson } from "@/lib/api";

interface Settings {
  preferredLanguage?: string;
  theme?: string;
}

/**
 * Returns the user's saved language preference (e.g. "en", "hi", "es", "zh").
 * Falls back to "en". Reads from the shared React Query cache so it's always
 * in sync with what the Profile tab saves without an extra network request.
 */
export function useLanguage(): string {
  const { data } = useQuery<Settings>({
    queryKey: ["settings"],
    queryFn: () => apiJson("/api/settings"),
    staleTime: 60_000,
  });
  return data?.preferredLanguage ?? "en";
}
