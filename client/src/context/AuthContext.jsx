import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { setUnauthorizedHandler } from '../services/api.js';
import {
  fetchCurrentUser,
  loginUser,
  registerUser,
} from '../services/authService.js';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../utils/tokenStorage.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    const storedToken = getStoredToken();
    if (!storedToken) {
      setIsLoading(false);
      return undefined;
    }

    const controller = new AbortController();

    const loadUser = async () => {
      try {
        const result = await fetchCurrentUser(controller.signal);
        if (result?.success && result.data?.user) {
          setUser(result.data.user);
          setToken(storedToken);
        } else {
          logout();
        }
      } catch (error) {
        if (controller.signal.aborted || error.cause?.code === 'ERR_CANCELED') {
          return;
        }
        if (error.status === 401) {
          logout();
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    loadUser();

    return () => controller.abort();
  }, [logout]);

  const register = useCallback(async ({ name, email, password }) => {
    const result = await registerUser({ name, email, password });
    const nextToken = result?.data?.token;
    const nextUser = result?.data?.user;

    if (nextToken && nextUser) {
      setStoredToken(nextToken);
      setToken(nextToken);
      setUser(nextUser);
    }

    return result;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const result = await loginUser({ email, password });
    const nextToken = result?.data?.token;
    const nextUser = result?.data?.user;

    if (nextToken && nextUser) {
      setStoredToken(nextToken);
      setToken(nextToken);
      setUser(nextUser);
    }

    return result;
  }, []);

  const refreshUser = useCallback(async () => {
    const result = await fetchCurrentUser();
    if (result?.success && result.data?.user) {
      setUser(result.data.user);
    }
    return result;
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isLoading,
      register,
      login,
      logout,
      refreshUser,
    }),
    [user, token, isLoading, register, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
