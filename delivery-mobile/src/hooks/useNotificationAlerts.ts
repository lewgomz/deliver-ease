import { useEffect, useRef } from 'react';
import { useNotificationStore } from '../stores/notificationStore';
import { useMyJobs } from './useJobs';
import type { JobDto } from 'delivery-shared';

const EXPIRY_THRESHOLD_MS = 30 * 60_000; // 30 minutes

export function useNotificationAlerts() {
  const { data: myJobs } = useMyJobs();
  const lastAssignedCountRef = useRef<number | null>(null);
  const lastExpiryAlertRef = useRef<number>(0);

  const jobList = (Array.isArray(myJobs) ? myJobs : []) as JobDto[];

  useEffect(() => {
    if (jobList.length === 0) {
      lastAssignedCountRef.current = 0;
      return;
    }

    const addNotification = useNotificationStore.getState().addNotification;

    // Alert when new routes are assigned (count increased)
    if (lastAssignedCountRef.current !== null && jobList.length > lastAssignedCountRef.current) {
      addNotification({
        type: 'routes_assigned',
        title: `${jobList.length} route${jobList.length !== 1 ? 's' : ''} assigned`,
        message: 'Check your routes to get started',
        route: '/(app)/queue',
      });
    }
    lastAssignedCountRef.current = jobList.length;

    // Check for routes expiring within 30 minutes
    const now = Date.now();
    if (now - lastExpiryAlertRef.current < 5 * 60_000) return; // Throttle: max once per 5 min

    const expiringSoon = jobList.filter((job) => {
      const end = new Date(job.scheduledEnd).getTime();
      return end > now && end - now < EXPIRY_THRESHOLD_MS;
    });

    if (expiringSoon.length > 0) {
      lastExpiryAlertRef.current = now;
      addNotification({
        type: 'routes_expiring',
        title: `${expiringSoon.length} route${expiringSoon.length !== 1 ? 's' : ''} expiring soon`,
        message: 'Start your routes before they expire',
        route: '/(app)/queue',
      });
    }
  }, [jobList]);
}
