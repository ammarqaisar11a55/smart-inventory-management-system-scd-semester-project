/*
 * hooks/useFetch.js - Load data from the API with loading and error state.
 *
 * Usage: const { data, loading, error, reload } = useFetch(() => client.get('/x'), [deps]);
 * Every page uses this, so every page gets the same loading, error and
 * retry behaviour.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from '../api/client.js';

export default function useFetch(request, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const latest = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(request, deps);

  const reload = useCallback(async () => {
    const callId = ++latest.current; // ignore answers from older, slower requests
    setLoading(true);
    setError(null);
    try {
      const response = await load();
      if (callId === latest.current) setData(response.data);
    } catch (err) {
      if (callId === latest.current) setError(errorMessage(err));
    } finally {
      if (callId === latest.current) setLoading(false);
    }
  }, [load]);

  useEffect(() => { reload(); }, [reload]);

  return { data, loading, error, reload, setData };
}
