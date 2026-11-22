export type Density = "compact" | "regular" | "comfy";
export type Radius = "sharp" | "rounded" | "soft";
export type ChatBackground = "default" | "aurora" | "paper" | "mesh";

export interface AppearancePreferences {
  density: Density;
  radius: Radius;
  animations: boolean;
  glass: boolean;
  chatBackground: ChatBackground;
}

export const DEFAULT_APPEARANCE_PREFERENCES: AppearancePreferences = {
  density: "regular",
  radius: "rounded",
  animations: true,
  glass: false,
  chatBackground: "default",
};

const STORAGE_KEY = "nexory-appearance";
const STORAGE_VERSION = 2;

const CHAT_BACKGROUNDS: Record<ChatBackground, string> = {
  default: "var(--nx-canvas)",
  aurora: "radial-gradient(circle at 30% 20%, rgba(124,92,255,0.3), transparent 55%), #060608",
  paper: "radial-gradient(circle at 50% 50%, #1a1820, #060608)",
  mesh: "linear-gradient(135deg, #1a1428 0%, #0a1a30 100%)",
};

export function loadAppearancePreferences(): AppearancePreferences {
  if (typeof localStorage === "undefined") return DEFAULT_APPEARANCE_PREFERENCES;
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return DEFAULT_APPEARANCE_PREFERENCES;

  try {
    const parsed: Partial<AppearancePreferences> & { version?: number } = JSON.parse(stored);
    return {
      density: ["compact", "regular", "comfy"].includes(parsed.density || "")
        ? parsed.density as Density
        : DEFAULT_APPEARANCE_PREFERENCES.density,
      radius: ["sharp", "rounded", "soft"].includes(parsed.radius || "")
        ? parsed.radius as Radius
        : DEFAULT_APPEARANCE_PREFERENCES.radius,
      animations: typeof parsed.animations === "boolean" ? parsed.animations : DEFAULT_APPEARANCE_PREFERENCES.animations,
      glass: parsed.version === STORAGE_VERSION && parsed.glass === true,
      chatBackground: ["default", "aurora", "paper", "mesh"].includes(parsed.chatBackground || "")
        ? parsed.chatBackground as ChatBackground
        : DEFAULT_APPEARANCE_PREFERENCES.chatBackground,
    };
  } catch (error) {
    console.warn("Could not read appearance preferences", error);
    return DEFAULT_APPEARANCE_PREFERENCES;
  }
}

export function applyAppearancePreferences(preferences: AppearancePreferences) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.density = preferences.density;
  root.dataset.radius = preferences.radius;
  root.dataset.animations = preferences.animations ? "on" : "off";
  root.dataset.glass = preferences.glass ? "on" : "off";
  root.style.setProperty("--nx-chat-background", CHAT_BACKGROUNDS[preferences.chatBackground]);
}

export function saveAppearancePreferences(preferences: AppearancePreferences) {
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...preferences, version: STORAGE_VERSION }));
  }
  applyAppearancePreferences(preferences);
}
