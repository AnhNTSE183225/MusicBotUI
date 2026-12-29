import logoIcon from "@/assets/logo_icon.svg";
import logoIconChristmas from "@/assets/themes/christmas/logo_icon.svg";
import logoIconInferno from "@/assets/themes/inferno/logo_icon.svg";
import type { ThemeId } from "@/lib/theme";

export function getThemeLogo(theme: ThemeId): string {
  switch (theme) {
    case "christmas":
      return logoIconChristmas;
    case "inferno":
      return logoIconInferno;
    case "emerald":
    default:
      return logoIcon;
  }
}
