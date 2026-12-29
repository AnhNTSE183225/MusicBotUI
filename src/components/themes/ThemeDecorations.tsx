import { THEME_REGISTRY } from "@/components/themes/themeRegistry";
import type { ThemeId } from "@/lib/theme";

export function ThemeBackdrop({
  theme,
  intensity = "room",
}: {
  theme: ThemeId;
  intensity?: "room" | "signin";
}) {
  return THEME_REGISTRY[theme].chrome.renderBackdrop(intensity);
}

export function ThemeHeaderDivider({ theme }: { theme: ThemeId }) {
  return THEME_REGISTRY[theme].chrome.renderHeaderDivider();
}

export function ThemeCardAccent({
  theme,
  drips,
  variant = "card",
}: {
  theme: ThemeId;
  drips?: readonly string[] | undefined;
  variant?: "card" | "modal";
}) {
  return THEME_REGISTRY[theme].chrome.renderCardAccent(variant, drips);
}

export function ThemeCornerAccent({ theme }: { theme: ThemeId }) {
  return THEME_REGISTRY[theme].chrome.renderCornerAccent();
}

export function ThemeFooterMark({ theme }: { theme: ThemeId }) {
  return THEME_REGISTRY[theme].chrome.renderFooterMark();
}

export function ThemeStoppedRecord({ theme }: { theme: ThemeId }) {
  return THEME_REGISTRY[theme].media.renderStoppedRecord();
}

export function ThemeEmptyQueueArt({ theme }: { theme: ThemeId }) {
  return THEME_REGISTRY[theme].media.renderEmptyQueueArt();
}

export function ThemeListenInAccent({ theme }: { theme: ThemeId }) {
  return THEME_REGISTRY[theme].media.renderListenInAccent();
}

export function ThemeSignInSideAccent({ theme }: { theme: ThemeId }) {
  return THEME_REGISTRY[theme].media.renderSignInSideAccent();
}

export function ThemeIntroBanner({
  theme,
  variant = "room",
}: {
  theme: ThemeId;
  variant?: "room" | "signin";
}) {
  return THEME_REGISTRY[theme].chrome.renderIntroBanner(variant);
}

export function ThemeSignInFooter({ theme }: { theme: ThemeId }) {
  return THEME_REGISTRY[theme].media.renderSignInFooter();
}
