// ─── useCurrentUser ──────────────────────────────────────────────────────────
// Fetches the authenticated user's profile including role from the backend.
// Caches result in module-level variable to avoid redundant requests.

import { useState, useEffect, useCallback } from "react";
import { useUser } from "@clerk/clerk-react";
import axiosInstance from "../lib/axios";

let _cachedUser = null;
let _cacheKey   = null; // clerk userId that was cached

export function useCurrentUser() {
  const { user: clerkUser, isLoaded, isSignedIn } = useUser();
  const [dbUser,   setDbUser]   = useState(_cachedUser);
  const [loading,  setLoading]  = useState(!_cachedUser && isSignedIn);
  const [error,    setError]    = useState(null);
  const [banReason, setBanReason] = useState(null);

  const fetchUser = useCallback(async () => {
    if (!isSignedIn) {
      _cachedUser = null;
      _cacheKey   = null;
      setDbUser(null);
      setBanReason(null);
      setLoading(false);
      return;
    }

    // Return cache if it matches current Clerk user
    if (_cachedUser && _cacheKey === clerkUser?.id) {
      setDbUser(_cachedUser);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data } = await axiosInstance.get("/auth/me");
      _cachedUser = data;
      _cacheKey   = clerkUser?.id;
      setDbUser(data);
      setBanReason(null);
      setError(null);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        _cachedUser = null;
        _cacheKey = null;
        setDbUser(null);
      }
      if (status === 403) {
        setBanReason(
          err?.response?.data?.reason ||
          err?.response?.data?.message ||
          "Your account has been suspended."
        );
      } else {
        setBanReason(null);
      }
      console.error("useCurrentUser fetch failed:", err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, clerkUser?.id]);

  useEffect(() => {
    if (isLoaded) fetchUser();
  }, [isLoaded, fetchUser]);

  // Clear cache on sign-out
  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      _cachedUser = null;
      _cacheKey   = null;
      setDbUser(null);
      setBanReason(null);
    }
  }, [isLoaded, isSignedIn]);

  return {
    user:     dbUser,
    isAdmin:  dbUser?.role === "admin",
    isBanned: dbUser?.isActive === false || error?.response?.status === 403,
    banReason,
    loading,
    error,
    refetch:  fetchUser,
  };
}
