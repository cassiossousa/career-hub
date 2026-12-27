import { createContext, useContext } from 'react';

// Auth seam: career-hub-api has no user sessions yet, so App mounts the
// provider with a null session and every consumer resolves to guest.
// When auth lands, feed real session state into this provider and wrap
// appRoutes with a guard in App.tsx - call sites (Sidebar user row,
// future route guards) stay unchanged.
export interface Session {
  displayName: string;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session | null {
  return useContext(SessionContext);
}
