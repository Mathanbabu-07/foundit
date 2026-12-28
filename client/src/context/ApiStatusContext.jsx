import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { fetchApiHealth } from '../services/healthService.js';

const ApiStatusContext = createContext(null);

export function ApiStatusProvider({ children }) {
  const [state, setState] = useState({
    status: 'checking', // 'checking' | 'connected' | 'disconnected'
    message: 'Checking connection',
    environment: null,
    error: null,
  });

  const checkConnection = useCallback(async (signal) => {
    setState((prev) => ({
      ...prev,
      status: 'checking',
      message: 'Checking connection',
      error: null,
    }));

    try {
      const data = await fetchApiHealth(signal);

      if (data?.success) {
        setState({
          status: 'connected',
          message: data.message || 'FoundIt API is running',
          environment: data.environment || 'development',
          error: null,
        });
      } else {
        setState({
          status: 'disconnected',
          message: 'Unexpected response from API',
          environment: null,
          error: 'API returned an unsuccessful health response.',
        });
      }
    } catch (error) {
      if (signal?.aborted || error.cause?.code === 'ERR_CANCELED') {
        return;
      }

      setState({
        status: 'disconnected',
        message: 'Disconnected',
        environment: null,
        error: error.message || 'Unable to reach the FoundIt backend server.',
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    checkConnection(controller.signal);

    return () => controller.abort();
  }, [checkConnection]);

  const value = useMemo(
    () => ({
      ...state,
      checkConnection: () => checkConnection(),
    }),
    [state, checkConnection],
  );

  return (
    <ApiStatusContext.Provider value={value}>
      {children}
    </ApiStatusContext.Provider>
  );
}

export function useApiStatus() {
  const context = useContext(ApiStatusContext);
  if (!context) {
    throw new Error('useApiStatus must be used within an ApiStatusProvider');
  }
  return context;
}
