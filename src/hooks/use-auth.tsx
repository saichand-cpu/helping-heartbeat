import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { initializeMobilePushNotifications } from "@/lib/mobile-push";

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Register native FCM tokens after authentication. Web users are ignored
  // by Capacitor.isNativePlatform() inside the push module.
  useEffect(() => {
    if (!session?.access_token || !user?.id) return;
    void initializeMobilePushNotifications(session.access_token, user.id);
  }, [session?.access_token, user?.id]);

  return { session, user, loading };
}
