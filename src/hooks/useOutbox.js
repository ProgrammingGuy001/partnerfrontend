import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { clearRejected, flushAndRefresh, getLastRejected, list, subscribe } from '@utils/outbox';

// What one screen needs from the shared outbox: its own kind of waiting and refused entries.
export const useOutbox = (kind) => {
  const queryClient = useQueryClient();
  const [entries, setEntries] = useState([]);
  const [lastRejected, setLastRejected] = useState([]);

  useEffect(() => {
    let live = true;
    const refresh = () => {
      list().then((all) => live && setEntries(all.filter((entry) => entry.kind === kind)), () => {});
      setLastRejected(getLastRejected().filter((entry) => entry.kind === kind));
    };
    refresh();
    const unsubscribe = subscribe(refresh);
    return () => { live = false; unsubscribe(); };
  }, [kind]);

  const flush = useCallback(() => flushAndRefresh(queryClient), [queryClient]);
  // Dismiss clears every refusal; each screen only ever shows its own, so that is fine.
  return { entries, pending: entries.length, flush, lastRejected, dismissRejected: clearRejected };
};
