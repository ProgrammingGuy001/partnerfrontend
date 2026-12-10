import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { clearRejected, flushAndRefresh, getLastRejected, list, subscribe } from '@utils/attendanceOutbox';

export const useAttendanceOutbox = () => {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(0);
  const [lastRejected, setLastRejected] = useState(getLastRejected());

  useEffect(() => {
    let live = true;
    const refresh = () => {
      list().then((entries) => live && setPending(entries.length), () => {});
      setLastRejected(getLastRejected());
    };
    refresh();
    const unsubscribe = subscribe(refresh);
    return () => { live = false; unsubscribe(); };
  }, []);

  const flush = useCallback(() => flushAndRefresh(queryClient), [queryClient]);
  return { pending, flush, lastRejected, dismissRejected: clearRejected };
};
