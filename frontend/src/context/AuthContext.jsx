import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import authApi from "../services/api/authApi";
import {
  AUTH_EXPIRED_EVENT,
  AUTH_REFRESHED_EVENT,
  SESSION_KEY,
  generation,
} from "../services/api/tokenStorage";
import { TOKEN_STORAGE_KEY } from "../config";

/**
 * Authentication context. All auth calls go through the authApi service so the
 * mock/API boundary stays in one place.
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [restoreError, setRestoreError] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Restore the session once on first load; later synchronisations are driven
  // by explicit events below rather than by re-fetching on every render.
  useEffect(() => {
    const syncCurrentUser = () => {
      authApi
        .getCurrentUser()
        .then((restored) => {
          if (mountedRef.current) setUser(restored ?? null);
        })
        .catch(() => {
          if (mountedRef.current) setUser(null);
        });
    };

    function handleStorageChange(event) {
      if (event.key === SESSION_KEY && event.newValue) {
        // Replace cached role-specific screens when a different account signs in.
        window.location.reload();
        return;
      }
      if (
        event.key === "campuscare_mock_db_v1" ||
        event.key === "campuscare:users-updated"
      ) {
        syncCurrentUser();
      } else if (event.key === TOKEN_STORAGE_KEY && !event.newValue) {
        // Another tab cleared the token (e.g. on expiry/logout).
        if (mountedRef.current) setUser(null);
      }
    }

    function handleAuthExpired() {
      // apiClient already cleared local storage; keep context in sync so
      // ProtectedRoute can redirect instead of showing stale protected UI.
      if (mountedRef.current) setUser(null);
    }

    function handleAuthRefreshed(event) {
      const refreshedUser = event.detail?.user;
      if (refreshedUser && mountedRef.current) setUser(refreshedUser);
    }

    window.addEventListener("campuscare:users-updated", syncCurrentUser);
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    window.addEventListener(AUTH_REFRESHED_EVENT, handleAuthRefreshed);

    // Single initial fetch (the token may be refreshed by the interceptor if expired).
    let cancelled = false;
    const session = generation();
    const resume = () => {
      if (session !== generation()) window.location.reload();
    };
    window.addEventListener("pageshow", resume);
    authApi
      .getCurrentUser()
      .then((restored) => {
        if (!cancelled && mountedRef.current && session === generation())
          setUser(restored ?? null);
      })
      .catch(() => {
        if (!cancelled && mountedRef.current) {
          setUser(null);
          setRestoreError(
            Boolean(window.localStorage.getItem(TOKEN_STORAGE_KEY)),
          );
        }
      })
      .finally(() => {
        if (!cancelled && mountedRef.current) setInitializing(false);
      });

    return () => {
      cancelled = true;
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("campuscare:users-updated", syncCurrentUser);
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
      window.removeEventListener(AUTH_REFRESHED_EVENT, handleAuthRefreshed);
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const { user: loggedIn } = await authApi.login({ email, password });
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(async (payload) => {
    const { user: created } = await authApi.register(payload);
    setUser(created);
    return created;
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const updated = await authApi.updateProfile(payload);
    setUser(updated);
    return updated;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  if (restoreError && !user)
    return (
      <main className="mx-auto max-w-md space-y-4 p-6">
        <p role="alert">
          Could not restore your session. Check your connection.
        </p>
        <button
          className="text-teal underline"
          onClick={() => window.location.reload()}
        >
          Retry
        </button>
        <button
          className="ml-4 underline"
          onClick={() => {
            setRestoreError(false);
            logout().catch(() => {});
          }}
        >
          Sign out
        </button>
      </main>
    );

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        initializing,
        isAuthenticated: Boolean(user),
        login,
        register,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
