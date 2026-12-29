import type { ReactNode } from "react";
import { ListMusic } from "lucide-react";
import {
  FallingSnow,
  HollySprig,
  SnowCap,
  SnowmanCorner,
  SnowmanEmptyQueue,
  SnowmanFooter,
  SnowmanSignIn,
  StringLightsGarland,
  WrappedRecordArt,
} from "@/components/themes/ChristmasDecorations";
import {
  EmberGlowFooter,
  ForgeRim,
  ForgedVinylRecord,
  InfernoCornerSigil,
  InfernoEmptyQueue,
  InfernoFireWall,
  MoltenCrackDivider,
  RisingEmbers,
} from "@/components/themes/InfernoDecorations";
import { NewYearCountdown } from "@/components/themes/NewYearCountdown";
import {
  MidnightVinylRecord,
  NewYearCornerStarburst,
  NewYearEmptyQueue,
  NewYearFireworksBackdrop,
  NewYearFooterSpark,
  NewYearGarlandDivider,
  NewYearGoldRim,
  NewYearSignInTagline,
} from "@/components/themes/NewYearDecorations";
import type { ThemeId } from "@/lib/theme";

interface ThemeChromeSlots {
  renderBackdrop: (intensity: "room" | "signin") => ReactNode;
  renderHeaderDivider: () => ReactNode;
  renderCardAccent: (variant: "card" | "modal", drips?: readonly string[]) => ReactNode;
  renderCornerAccent: () => ReactNode;
  renderFooterMark: () => ReactNode;
  renderIntroBanner: (variant: "room" | "signin") => ReactNode;
}

interface ThemeMediaSlots {
  renderStoppedRecord: () => ReactNode;
  renderEmptyQueueArt: () => ReactNode;
  renderListenInAccent: () => ReactNode;
  renderSignInSideAccent: () => ReactNode;
  renderSignInFooter: () => ReactNode;
}

interface ThemeSlotBundle {
  chrome: ThemeChromeSlots;
  media: ThemeMediaSlots;
}

const renderNull = (): ReactNode => null;

// Exhaustive registry: adding a new ThemeId forces compile-time registration of its slots here.
export const THEME_REGISTRY: Record<ThemeId, ThemeSlotBundle> = {
  newyear: {
    chrome: {
      renderBackdrop: (intensity) => <NewYearFireworksBackdrop intensity={intensity} />,
      renderHeaderDivider: () => <NewYearGarlandDivider />,
      renderCardAccent: (variant) => <NewYearGoldRim variant={variant} />,
      renderCornerAccent: () => <NewYearCornerStarburst />,
      renderFooterMark: () => <NewYearFooterSpark />,
      renderIntroBanner: (variant) => <NewYearCountdown variant={variant} />,
    },
    media: {
      renderStoppedRecord: () => <MidnightVinylRecord />,
      renderEmptyQueueArt: () => <NewYearEmptyQueue />,
      renderListenInAccent: renderNull,
      renderSignInSideAccent: renderNull,
      renderSignInFooter: () => <NewYearSignInTagline />,
    },
  },
  christmas: {
    chrome: {
      renderBackdrop: () => <FallingSnow />,
      renderHeaderDivider: () => <StringLightsGarland />,
      renderCardAccent: (variant, drips) =>
        drips ? <SnowCap drips={drips} variant={variant} /> : <SnowCap variant={variant} />,
      renderCornerAccent: () => <SnowmanCorner />,
      renderFooterMark: () => <SnowmanFooter />,
      renderIntroBanner: renderNull,
    },
    media: {
      renderStoppedRecord: () => <WrappedRecordArt />,
      renderEmptyQueueArt: () => <SnowmanEmptyQueue />,
      renderListenInAccent: () => <HollySprig />,
      renderSignInSideAccent: () => <SnowmanSignIn />,
      renderSignInFooter: () => (
        <div className="signin-snow-drift" aria-hidden="true">
          <span>Music brings us together.</span>
        </div>
      ),
    },
  },
  inferno: {
    chrome: {
      renderBackdrop: (intensity) => (
        <>
          <RisingEmbers />
          <InfernoFireWall intensity={intensity} />
        </>
      ),
      renderHeaderDivider: () => <MoltenCrackDivider />,
      renderCardAccent: (variant) => <ForgeRim variant={variant} />,
      renderCornerAccent: () => <InfernoCornerSigil />,
      renderFooterMark: () => <EmberGlowFooter />,
      renderIntroBanner: renderNull,
    },
    media: {
      renderStoppedRecord: () => <ForgedVinylRecord />,
      renderEmptyQueueArt: () => <InfernoEmptyQueue />,
      renderListenInAccent: renderNull,
      renderSignInSideAccent: renderNull,
      renderSignInFooter: () => (
        <div className="signin-inferno-tagline" aria-hidden="true">
          <span>Music brings us together.</span>
        </div>
      ),
    },
  },
  emerald: {
    chrome: {
      renderBackdrop: renderNull,
      renderHeaderDivider: renderNull,
      renderCardAccent: renderNull,
      renderCornerAccent: renderNull,
      renderFooterMark: renderNull,
      renderIntroBanner: renderNull,
    },
    media: {
      renderStoppedRecord: renderNull,
      renderEmptyQueueArt: () => <ListMusic size={30} />,
      renderListenInAccent: renderNull,
      renderSignInSideAccent: renderNull,
      renderSignInFooter: renderNull,
    },
  },
};
