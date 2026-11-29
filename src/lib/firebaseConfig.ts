import { deleteApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";
import { getAI, GoogleAIBackend, type AI } from "firebase/ai";
import type { EnvironmentCapabilities, FirebaseRuntimeConfig } from "../types/hybrid";

const STORAGE_KEY = "veildesk_firebase_config_v1";
const DEFAULT_CLOUD_MODEL = "gemini-3.5-flash-lite";

let cachedApp: FirebaseApp | null = null;
let cachedAI: AI | null = null;
let cachedFingerprint = "";

export function getEnvFirebaseConfig(): FirebaseRuntimeConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim() || "";
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || "";
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim() || "";

  if (!apiKey || !projectId || !appId || apiKey === "your_api_key") {
    return null;
  }

  return {
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket:
      import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || `${projectId}.firebasestorage.app`,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || "",
    appId,
    cloudModel: import.meta.env.VITE_FIREBASE_CLOUD_MODEL?.trim() || DEFAULT_CLOUD_MODEL,
    appCheckSiteKey: import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY?.trim() || undefined,
  };
}

export function getStoredFirebaseConfig(): FirebaseRuntimeConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseRuntimeConfig>;
    if (!parsed.apiKey || !parsed.projectId || !parsed.appId) return null;
    return {
      apiKey: parsed.apiKey.trim(),
      authDomain: parsed.authDomain?.trim() || `${parsed.projectId.trim()}.firebaseapp.com`,
      projectId: parsed.projectId.trim(),
      storageBucket:
        parsed.storageBucket?.trim() || `${parsed.projectId.trim()}.firebasestorage.app`,
      messagingSenderId: parsed.messagingSenderId?.trim() || "",
      appId: parsed.appId.trim(),
      cloudModel: parsed.cloudModel?.trim() || DEFAULT_CLOUD_MODEL,
      appCheckSiteKey: parsed.appCheckSiteKey?.trim() || undefined,
    };
  } catch {
    return null;
  }
}

export function saveStoredFirebaseConfig(config: FirebaseRuntimeConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  resetFirebaseInstance();
}

export function clearStoredFirebaseConfig(): void {
  localStorage.removeItem(STORAGE_KEY);
  resetFirebaseInstance();
}

export function getActiveFirebaseConfig(): FirebaseRuntimeConfig | null {
  return getStoredFirebaseConfig() || getEnvFirebaseConfig();
}

export function resetFirebaseInstance(): void {
  const apps = getApps();
  for (const app of apps) {
    if (app.name === "veildesk-hybrid-ai") {
      void deleteApp(app).catch(() => {});
    }
  }
  cachedApp = null;
  cachedAI = null;
  cachedFingerprint = "";
}

/**
 * Returns a Firebase AI Logic instance (`GoogleAIBackend`).
 * Even when no real Cloud Firebase project is configured yet, initializing a local
 * placeholder FirebaseApp still enables `InferenceMode.ONLY_ON_DEVICE` through the
 * official `firebase/ai` ChromeAdapter on Chrome 139+!
 */
export function getFirebaseAIContext(): {
  ai: AI;
  cloudConfigured: boolean;
  cloudModel: string;
  projectId: string | null;
} {
  const active = getActiveFirebaseConfig();
  const effectiveConfig: FirebaseRuntimeConfig = active ?? {
    apiKey: "local-on-device-only-placeholder",
    authDomain: "local-only.firebaseapp.com",
    projectId: "local-on-device-mode",
    storageBucket: "local-only.firebasestorage.app",
    messagingSenderId: "000000000000",
    appId: "1:000000000000:web:localondevice",
    cloudModel: DEFAULT_CLOUD_MODEL,
  };

  const fp = `${effectiveConfig.projectId}|${effectiveConfig.apiKey}|${effectiveConfig.appId}|${effectiveConfig.cloudModel}`;
  if (cachedAI && cachedApp && cachedFingerprint === fp) {
    return {
      ai: cachedAI,
      cloudConfigured: Boolean(active),
      cloudModel: effectiveConfig.cloudModel || DEFAULT_CLOUD_MODEL,
      projectId: active?.projectId ?? null,
    };
  }

  resetFirebaseInstance();

  const existing = getApps().find((a) => a.name === "veildesk-hybrid-ai");
  cachedApp = existing || initializeApp(effectiveConfig, "veildesk-hybrid-ai");

  if (active?.appCheckSiteKey && typeof window !== "undefined") {
    try {
      initializeAppCheck(cachedApp, {
        provider: new ReCaptchaV3Provider(active.appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    } catch {
      // Ignore duplicate App Check initialization during HMR
    }
  }

  cachedAI = getAI(cachedApp, { backend: new GoogleAIBackend() });
  cachedFingerprint = fp;

  return {
    ai: cachedAI,
    cloudConfigured: Boolean(active),
    cloudModel: effectiveConfig.cloudModel || DEFAULT_CLOUD_MODEL,
    projectId: active?.projectId ?? null,
  };
}

/**
 * Inspect browser Prompt API (Gemini Nano), Chrome version, network state,
 * and Firebase Cloud readiness.
 */
export async function detectEnvironmentCapabilities(): Promise<EnvironmentCapabilities> {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const chromeMatch = ua.match(/Chrome\/(\d+)/);
  const isChrome = Boolean(chromeMatch) && !/Edg\//.test(ua);
  const chromeMajorVersion = chromeMatch ? Number(chromeMatch[1]) : null;
  const online = typeof navigator !== "undefined" ? navigator.onLine : true;

  let promptApiStatus: EnvironmentCapabilities["promptApiStatus"] = "unsupported";
  try {
    const g = globalThis as unknown as {
      LanguageModel?: {
        availability?: (opts?: unknown) => Promise<string>;
      };
    };
    if (g.LanguageModel && typeof g.LanguageModel.availability === "function") {
      const avail = await g.LanguageModel.availability({
        expectedInputs: [{ type: "text", languages: ["en"] }],
        expectedOutputs: [{ type: "text", languages: ["en"] }],
      });
      if (
        avail === "available" ||
        avail === "downloadable" ||
        avail === "downloading" ||
        avail === "unavailable"
      ) {
        promptApiStatus = avail;
      } else {
        promptApiStatus = "unavailable";
      }
    }
  } catch {
    promptApiStatus = "unavailable";
  }

  const active = getActiveFirebaseConfig();
  return {
    online,
    isChrome,
    chromeMajorVersion,
    promptApiStatus,
    firebaseConfigured: Boolean(active),
    firebaseProjectId: active?.projectId ?? null,
    cloudModel: active?.cloudModel || DEFAULT_CLOUD_MODEL,
  };
}

/**
 * Parse pasted Firebase console snippet (either JSON or JS object literal `const firebaseConfig = { ... };`)
 */
export function parseFirebaseConfigSnippet(input: string): FirebaseRuntimeConfig | null {
  const cleaned = input.trim();
  if (!cleaned) return null;

  // Attempt strict JSON parse first
  try {
    const obj = JSON.parse(cleaned) as Partial<FirebaseRuntimeConfig>;
    if (obj.apiKey && obj.projectId && obj.appId) {
      return {
        apiKey: String(obj.apiKey),
        authDomain: String(obj.authDomain || `${obj.projectId}.firebaseapp.com`),
        projectId: String(obj.projectId),
        storageBucket: String(obj.storageBucket || `${obj.projectId}.firebasestorage.app`),
        messagingSenderId: String(obj.messagingSenderId || ""),
        appId: String(obj.appId),
        cloudModel: obj.cloudModel ? String(obj.cloudModel) : DEFAULT_CLOUD_MODEL,
        appCheckSiteKey: obj.appCheckSiteKey ? String(obj.appCheckSiteKey) : undefined,
      };
    }
  } catch {
    // Fall through to JS object literal key extraction
  }

  const extractField = (key: string): string => {
    const re = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const m = cleaned.match(re);
    return m ? m[1].trim() : "";
  };

  const apiKey = extractField("apiKey");
  const projectId = extractField("projectId");
  const appId = extractField("appId");
  if (!apiKey || !projectId || !appId) return null;

  return {
    apiKey,
    authDomain: extractField("authDomain") || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: extractField("storageBucket") || `${projectId}.firebasestorage.app`,
    messagingSenderId: extractField("messagingSenderId"),
    appId,
    cloudModel: extractField("cloudModel") || DEFAULT_CLOUD_MODEL,
    appCheckSiteKey: extractField("appCheckSiteKey") || undefined,
  };
}
