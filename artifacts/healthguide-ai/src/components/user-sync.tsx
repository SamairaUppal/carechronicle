import { useEffect } from "react";
import { useUser } from "@clerk/react";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * JIT-provisions the user row in the database on every sign-in.
 * Must be rendered inside ClerkProvider.
 */
export function UserSync() {
  const { user, isLoaded } = useUser();

  useEffect(() => {
    if (!isLoaded || !user) return;
    const email = user.primaryEmailAddress?.emailAddress;
    if (!email) return;

    fetch(`${base}/api/users/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined,
        email,
      }),
    }).catch(() => {});
  }, [isLoaded, user?.id]);

  return null;
}
