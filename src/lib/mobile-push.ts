import { Capacitor } from "@capacitor/core";
import { FirebaseMessaging } from "@capacitor-firebase/messaging";
import { supabase } from "@/integrations/supabase/client";

const HUMANLINK_ALL_USERS_TOPIC = "humanlink-all-users";

let nativeReady = false;
let registeredToken = "";

function subjectFromAccessToken(accessToken: string) {
  try {
    const payload = accessToken.split(".")[1];
    if (!payload) return "";
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    return String(JSON.parse(atob(normalized)).sub ?? "");
  } catch {
    return "";
  }
}

async function registerToken(token: string, accessToken: string) {
  const userId = subjectFromAccessToken(accessToken);
  const registrationKey = userId ? `${userId}:${token}` : "";
  if (!token || !accessToken || !registrationKey || registrationKey === registeredToken) return;

  const response = await fetch("/api/register-push-token", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      token,
      platform: Capacitor.getPlatform(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Push token registration failed (${response.status})`);
  }

  registeredToken = registrationKey;
}

export async function initializeMobilePushNotifications(accessToken?: string) {
  if (!Capacitor.isNativePlatform()) return;

  try {
    if (!nativeReady) {
      const permission = await FirebaseMessaging.requestPermissions();
      if (permission.receive !== "granted") return;

      await FirebaseMessaging.subscribeToTopic({ topic: HUMANLINK_ALL_USERS_TOPIC });

      await FirebaseMessaging.addListener("notificationReceived", (notification) => {
        console.info("HumanLink push notification received", notification);
      });

      await FirebaseMessaging.addListener("notificationActionPerformed", (event) => {
        const url = event.notification.data?.url;
        if (typeof url === "string" && url.length > 0) {
          try {
            const destination = new URL(url, window.location.origin);
            if (destination.origin === window.location.origin) {
              window.location.assign(`${destination.pathname}${destination.search}${destination.hash}`);
            }
          } catch {
            // Ignore malformed or external notification destinations.
          }
        }
      });

      nativeReady = true;
    }

    const { token } = await FirebaseMessaging.getToken();
    if (accessToken && token) await registerToken(token, accessToken);
  } catch (error) {
    console.warn("HumanLink mobile push initialization failed", error);
  }
}

export async function unregisterMobilePushNotifications() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const [{ data: sessionData }, tokenData] = await Promise.all([
      supabase.auth.getSession(),
      FirebaseMessaging.getToken(),
    ]);
    const accessToken = sessionData.session?.access_token;
    const token = tokenData.token;
    if (!accessToken || !token) return;
    const response = await fetch("/api/register-push-token", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ token }),
    });
    if (!response.ok) throw new Error(`Push token removal failed (${response.status})`);
    registeredToken = "";
  } catch (error) {
    console.warn("HumanLink mobile push unregistration failed", error);
  }
}

export { HUMANLINK_ALL_USERS_TOPIC };
