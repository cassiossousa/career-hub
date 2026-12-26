import { createContext, useContext } from 'react';

// Auth seam: career-hub-api has no user sessions yet, so the context
// default keeps every consumer on the guest session. When auth lands,
// mount a provider above the router and wrap appRoutes with a guard in
// App.tsx - call sites (Sidebar user row, future route guards) stay
// unchanged.
export interface Session {
  displayName: string;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session | null {
  return useContext(SessionContext);
}
