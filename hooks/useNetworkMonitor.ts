import { useState, useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';

export const useNetworkMonitor = () => {
  const [isConnected, setIsConnected] = useState(true);
  const [isSlow, setIsSlow] = useState(false);

  // 1. Check for basic connection (Offline/Online)
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsConnected(!!state.isConnected && !!state.isInternetReachable);
    });
    return () => unsubscribe();
  }, []);

  // 2. Check for "Slow" Internet (Latency Ping)
  const checkSpeed = async () => {
    if (!isConnected) return; // Don't check speed if offline

    const startTime = Date.now();
    try {
      // Fetch a tiny image from a reliable server (like Google or your own backend)
      // We use a timestamp to prevent caching
      await fetch('https://www.google.com/favicon.ico?' + startTime, {
        method: 'HEAD', // HEAD request is lighter than GET
        cache: 'no-store',
      });
      
      const endTime = Date.now();
      const duration = endTime - startTime;

      // If it takes longer than 3 seconds (3000ms), we consider it SLOW
      if (duration > 3000) {
        setIsSlow(true);
      } else {
        setIsSlow(false);
      }
    } catch (error) {
      // If the ping fails entirely, they might be offline or super slow
      setIsSlow(true); 
    }
  };

  // Run the speed check every 10 seconds
  useEffect(() => {
    const interval = setInterval(checkSpeed, 10000);
    return () => clearInterval(interval);
  }, [isConnected]);

  return { isConnected, isSlow };
};