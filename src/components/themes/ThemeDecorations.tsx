import { ListMusic } from 'lucide-react'
import logoIcon from '@/assets/logo_icon.svg'
import logoIconChristmas from '@/assets/themes/christmas/logo_icon.svg'
import logoIconInferno from '@/assets/themes/inferno/logo_icon.svg'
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
} from '@/components/themes/ChristmasDecorations'
import {
  EmberGlowFooter,
  ForgeRim,
  ForgedVinylRecord,
  InfernoCornerSigil,
  InfernoEmptyQueue,
  InfernoFireWall,
  MoltenCrackDivider,
  RisingEmbers,
} from '@/components/themes/InfernoDecorations'
import type { ThemeId } from '@/lib/theme'

export function getThemeLogo(theme: ThemeId): string {
  switch (theme) {
    case 'christmas':
      return logoIconChristmas
    case 'inferno':
      return logoIconInferno
    case 'emerald':
      return logoIcon
  }
}

export function ThemeBackdrop({
  theme,
  intensity = 'room',
}: {
  theme: ThemeId
  intensity?: 'room' | 'signin'
}) {
  if (theme === 'christmas') return <FallingSnow />
  if (theme === 'inferno') {
    return (
      <>
        <RisingEmbers />
        <InfernoFireWall intensity={intensity} />
      </>
    )
  }
  return null
}

export function ThemeHeaderDivider({ theme }: { theme: ThemeId }) {
  if (theme === 'christmas') return <StringLightsGarland />
  if (theme === 'inferno') return <MoltenCrackDivider />
  return null
}

export function ThemeCardAccent({
  theme,
  drips,
  variant = 'card',
}: {
  theme: ThemeId
  drips?: readonly string[] | undefined
  variant?: 'card' | 'modal'
}) {
  if (theme === 'christmas') {
    return drips ? <SnowCap drips={drips} variant={variant} /> : <SnowCap variant={variant} />
  }
  if (theme === 'inferno') return <ForgeRim variant={variant} />
  return null
}

export function ThemeCornerAccent({ theme }: { theme: ThemeId }) {
  if (theme === 'christmas') return <SnowmanCorner />
  if (theme === 'inferno') return <InfernoCornerSigil />
  return null
}

export function ThemeFooterMark({ theme }: { theme: ThemeId }) {
  if (theme === 'christmas') return <SnowmanFooter />
  if (theme === 'inferno') return <EmberGlowFooter />
  return null
}

export function ThemeStoppedRecord({ theme }: { theme: ThemeId }) {
  if (theme === 'christmas') return <WrappedRecordArt />
  if (theme === 'inferno') return <ForgedVinylRecord />
  return null
}

export function ThemeEmptyQueueArt({ theme }: { theme: ThemeId }) {
  if (theme === 'christmas') return <SnowmanEmptyQueue />
  if (theme === 'inferno') return <InfernoEmptyQueue />
  return <ListMusic size={30} />
}

export function ThemeListenInAccent({ theme }: { theme: ThemeId }) {
  if (theme === 'christmas') return <HollySprig />
  return null
}

export function ThemeSignInSideAccent({ theme }: { theme: ThemeId }) {
  if (theme === 'christmas') return <SnowmanSignIn />
  return null
}
