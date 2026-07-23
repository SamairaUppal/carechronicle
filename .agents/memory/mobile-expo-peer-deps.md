---
name: Mobile Expo peer deps
description: Peer dependency gotchas for @clerk/clerk-expo in the vitalens-mobile artifact
---

## Rules

- `@clerk/clerk-expo` requires `expo-auth-session` and `expo-web-browser` installed explicitly — pnpm does not auto-install peer deps and Metro will 500 with "Unable to resolve module expo-auth-session" if they are missing.
- Use `pnpm exec expo install expo-auth-session expo-web-browser` from the artifact dir to get the SDK-correct versions.
- `expo-secure-store` leaves a broken `_tmp_*` directory on install in this environment (ENOENT watch error crashes Metro). Use `@react-native-async-storage/async-storage` for the Clerk `tokenCache` instead — it is already in the Expo default deps and works without a native build.

**Why:** Encountered both issues on first install; Metro crashed with a 500 bundle response in each case.

**How to apply:** Any time @clerk/clerk-expo is added or upgraded, install its auth-session/web-browser peers explicitly and avoid expo-secure-store.
