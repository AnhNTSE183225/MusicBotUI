import logoIcon from "@/assets/logo_icon.svg";
import logoIconChristmas from "@/assets/themes/christmas/logo_icon.svg";
import logoIconInferno from "@/assets/themes/inferno/logo_icon.svg";
import logoIconNewYear from "@/assets/themes/newyear/logo_icon.svg";
import type { ThemeId } from "@/lib/theme";

const THEME_LOGOS: Record<ThemeId, string> = {
  newyear: logoIconNewYear,
  christmas: logoIconChristmas,
  inferno: logoIconInferno,
  emerald: logoIcon,
};

export function getThemeLogo(theme: ThemeId): string {
  return THEME_LOGOS[theme];
}
