import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!socket) {
      socket = io('/', { path: '/socket.io' });
    }
    socketRef.current = socket;

    return () => {
      // Keep socket alive at app level - don't disconnect on unmount
    };
  }, []);

  return socketRef.current;
}
