import { useState, useEffect } from 'react';
import { differenceInSeconds } from 'date-fns';

interface JobTimer {
  secondsRemaining: number;
  isUrgent: boolean;
  isExpired: boolean;
  formatted: string;
}

export function useJobTimer(expiresAt: string): JobTimer {
  const [secondsRemaining, setSecondsRemaining] = useState(() =>
    Math.max(0, differenceInSeconds(new Date(expiresAt), new Date())),
  );

  useEffect(() => {
    const interval = setInterval(() => {
      const remaining = Math.max(0, differenceInSeconds(new Date(expiresAt), new Date()));
      setSecondsRemaining(remaining);
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const formatted = `${minutes}:${String(seconds).padStart(2, '0')}`;

  return {
    secondsRemaining,
    isUrgent: secondsRemaining > 0 && secondsRemaining < 120,
    isExpired: secondsRemaining === 0,
    formatted,
  };
}
