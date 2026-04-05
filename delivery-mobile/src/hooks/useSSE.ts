import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';
import { useAuthStore } from '../stores/authStore';
import { useNotificationStore } from '../stores/notificationStore';
import { useNewJobsStore } from '../stores/newJobsStore';
import { useNotificationPrefsStore } from '../stores/notificationPrefsStore';
import { showSuccessToast } from '../utils/toast';
import type { SSEEvent } from 'delivery-shared';
import { POLLING_CONFIG } from '../config/app.config';

const SSE_URL = `${process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000'}/jobs/events`;

export function useSSE() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!accessToken) return;

    const connect = () => {
      try {
        const RNEventSource = require('react-native-sse').default;
        const es = new RNEventSource(SSE_URL, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        es.addEventListener('job_available', (event: { data: string }) => {
          const payload: SSEEvent = JSON.parse(event.data);
          queryClient.invalidateQueries({ queryKey: ['jobs', 'available'] });
          queryClient.invalidateQueries({ queryKey: ['stats'] });
          useNewJobsStore.getState().addRecentJob(payload.job.id);
          const jobsEnabled = useNotificationPrefsStore.getState().isEnabled('jobs_available');
          const pay = (payload.job.payAmount / 100).toFixed(2);
          if (jobsEnabled) {
            showSuccessToast(`New job available: $${pay}`);
          }
          useNotificationStore.getState().addNotification({
            type: 'jobs_available',
            title: 'New job available',
            message: `$${pay} job near ${payload.job.pickupAddress}`,
            route: '/(app)/jobs',
          });
        });

        es.addEventListener('job_claimed', () => {
          queryClient.invalidateQueries({ queryKey: ['jobs', 'available'] });
        });

        es.addEventListener('job_expired', () => {
          queryClient.invalidateQueries({ queryKey: ['jobs', 'available'] });
        });

        es.addEventListener('error', () => {
          es.close();
          scheduleReconnect();
        });

        eventSourceRef.current = es;
      } catch {
        scheduleReconnect();
      }
    };

    const scheduleReconnect = () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = setTimeout(connect, POLLING_CONFIG.SSE_RECONNECT_MS);
    };

    const handleAppState = (state: AppStateStatus) => {
      if (state === 'active' && !eventSourceRef.current) {
        connect();
      } else if (state === 'background') {
        eventSourceRef.current?.close();
        eventSourceRef.current = null;
      }
    };

    connect();
    const subscription = AppState.addEventListener('change', handleAppState);

    return () => {
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      subscription.remove();
    };
  }, [accessToken, queryClient]);
}
