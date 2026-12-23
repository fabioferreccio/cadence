import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type {
  BlockCompletedEvent,
  BootstrapState,
  SleepGapDetectedEvent,
} from '../api/cadenceClient';
import { useCadenceClient } from './CadenceClientContext';
import {
  CADENCE_BOOTSTRAP_KEY,
  CADENCE_DAILY_REPORT_KEY,
  CADENCE_DAY_OVERVIEW_KEY,
  CADENCE_HOLIDAYS_KEY,
  CADENCE_MONTHLY_REPORT_KEY,
  CADENCE_WORKDAY_MAP_KEY,
} from './useCadenceData';

export interface CadenceEventState {
  syncingAccountIds: string[];
  syncErrors: Record<string, string>;
  isSyncing: boolean;
}

export function useCadenceEvents(
  onSleepGapDetected?: (payload: SleepGapDetectedEvent) => void,
  onBlockCompleted?: (payload: BlockCompletedEvent) => void,
): CadenceEventState {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  const [syncingSet, setSyncingSet] = useState<Set<string>>(() => new Set());
  const [syncErrors, setSyncErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let disposed = false;
    const unlisteners: Array<() => void> = [];

    const register = async (promise: Promise<() => void>) => {
      const unlisten = await promise;
      if (disposed) {
        unlisten();
      } else {
        unlisteners.push(unlisten);
      }
    };

    void register(
      client.onEvent('cadence://timer-tick', (payload) => {
        queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            timer: {
              state: payload.state,
              active_block_id: payload.active_block_id,
              active_block_title: payload.active_block_title,
              active_block_type: payload.active_block_type,
              remaining_sec: payload.remaining_sec,
              total_sec: payload.total_sec,
              next_hint: payload.next_hint,
            },
          };
        });
      }),
    );

    void register(
      client.onEvent('cadence://schedule-updated', () => {
        void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
        void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
        void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
        void queryClient.invalidateQueries({ queryKey: CADENCE_HOLIDAYS_KEY });
        void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
        void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
      }),
    );

    void register(
      client.onEvent('cadence://timecard-updated', () => {
        void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
        void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
        void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
        void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
        void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
      }),
    );

    void register(
      client.onEvent('cadence://sync-status', (payload) => {
        setSyncingSet((prev) => {
          const next = new Set(prev);
          if (payload.status === 'syncing') {
            next.add(payload.account_id);
          } else {
            next.delete(payload.account_id);
          }
          return next;
        });

        setSyncErrors((prev) => {
          if (payload.status === 'error' && payload.message) {
            return { ...prev, [payload.account_id]: payload.message };
          }
          if (payload.status === 'ok' && payload.account_id in prev) {
            const copy = { ...prev };
            delete copy[payload.account_id];
            return copy;
          }
          return prev;
        });

        if (payload.status === 'expired' || payload.status === 'error' || payload.status === 'ok') {
          void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
        }
      }),
    );

    void register(
      client.onEvent('cadence://sleep-gap-detected', (payload) => {
        queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
          prev ? { ...prev, pending_sleep_gap: payload } : prev,
        );
        onSleepGapDetected?.(payload);
      }),
    );

    void register(
      client.onEvent('cadence://block-completed', (payload) => {
        onBlockCompleted?.(payload);
      }),
    );

    return () => {
      disposed = true;
      for (const unlisten of unlisteners) {
        unlisten();
      }
    };
  }, [client, onSleepGapDetected, onBlockCompleted, queryClient]);

  return {
    syncingAccountIds: Array.from(syncingSet),
    syncErrors,
    isSyncing: syncingSet.size > 0,
  };
}
