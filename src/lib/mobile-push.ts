import { Capacitor } from "@capacitor/core";
import { FirebaseMessaging } from "@capacitor-firebase/messaging";

const HUMANLINK_ALL_USERS_TOPIC = "humanlink-all-users";

let nativeReady = false;
let registeredToken = "";

function navigateToNotificationTarget(value: unknown) {
  // Push payloads are external input. Only allow app-local absolute paths;
  // reject protocol-relative, javascript:, and external URLs.
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return;

  try {
    const target = new URL(value, window.location.origin);
    if (target.origin !== window.location.origin) return;

    window.location.assign(`${target.pathname}${target.search}${target.hash}`);
  } catch {
    // Ignore malformed notification destinations rather than navigating.
  }
}

async function registerToken(token: string, accessToken: string, userId: string) {
  const registrationKey = `${userId}:${token}`;
  if (!token || !accessToken || !userId || registrationKey === registeredToken) return;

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

export async function initializeMobilePushNotifications(accessToken?: string, userId?: string) {
  if (!Capacitor.isNativePlatform()) return;

  try {
    if (!nativeReady) {
      const permission = await FirebaseMessaging.requestPermissions();
      if (permission.receive !== "granted") return;

      await FirebaseMessaging.subscribeToTopic({
        topic: HUMANLINK_ALL_USERS_TOPIC,
      });

      await FirebaseMessaging.addListener("notificationReceived", (notification) => {
        console.info("HumanLink push notification received", notification);
      });

      await FirebaseMessaging.addListener("notificationActionPerformed", (event) => {
        navigateToNotificationTarget(event.notification.data?.url);
      });

      nativeReady = true;
    }

    const { token } = await FirebaseMessaging.getToken();
    if (accessToken && userId && token) {
      await registerToken(token, accessToken, userId);
    }
  } catch (error) {
    console.warn("HumanLink mobile push initialization failed", error);
  }
}

export { HUMANLINK_ALL_USERS_TOPIC };
