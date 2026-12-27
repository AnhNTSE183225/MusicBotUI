import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { applyThemeToDocument, DEFAULT_THEME, isThemeId, THEMES } from '@/lib/theme'
import { buildAmbientGradient } from '@/lib/ambientColor'
import { RisingEmbers } from '@/components/themes/InfernoDecorations'
import { AuthGateOverlay } from '@/components/music-room/RoomOverlays'

describe('Inferno theme support', () => {
  beforeEach(() => {
    document.head.innerHTML = [
      '<link rel="icon" href="/themes/christmas/favicon.svg" />',
      '<link rel="alternate icon" href="/themes/christmas/favicon.ico" />',
      '<link rel="apple-touch-icon" href="/themes/christmas/apple-touch-icon.png" />',
    ].join('')
    document.documentElement.dataset['theme'] = 'christmas'
  })

  it('registers inferno as the default theme and validates ThemeId', () => {
    expect(DEFAULT_THEME).toBe('inferno')
    expect(THEMES[0]?.id).toBe('inferno')
    expect(THEMES.map((t) => t.id)).toContain('inferno')
    expect(isThemeId('inferno')).toBe(true)
    expect(isThemeId('invalid')).toBe(false)
  })

  it('applies inferno dataset attribute and icon links to document', () => {
    applyThemeToDocument('inferno')
    expect(document.documentElement.dataset['theme']).toBe('inferno')
    expect(document.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('/themes/inferno/favicon.svg')
    expect(document.querySelector('link[rel="alternate icon"]')?.getAttribute('href')).toBe('/themes/inferno/favicon.ico')
    expect(document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href')).toBe('/themes/inferno/apple-touch-icon.png')
  })

  it('builds obsidian forge ambient gradient for inferno theme', () => {
    const gradient = buildAmbientGradient({ primary: 'rgb(200, 100, 50)', secondary: 'rgb(80, 40, 20)' }, 'inferno')
    expect(gradient).toContain('rgb(104, 24, 10)')
    expect(gradient).toContain('rgb(62, 16, 8)')
  })

  it('pauses rising embers CSS layer when document becomes hidden', () => {
    const { container } = render(<RisingEmbers />)
    const layer = container.querySelector('.inferno-embers-layer')
    expect(layer).not.toBeNull()
    expect(layer).not.toHaveClass('is-paused')

    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(layer).toHaveClass('is-paused')

    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(layer).not.toHaveClass('is-paused')
  })

  it('renders inferno fire wall, molten seam, and theme switcher on sign-in gate', () => {
    const onSelectTheme = vi.fn()
    const { container } = render(
      <AuthGateOverlay theme="inferno" themes={THEMES} onSelectTheme={onSelectTheme} />,
    )
    expect(container.querySelector('.inferno-firewall.is-signin')).not.toBeNull()
    expect(container.querySelector('.inferno-seam')).not.toBeNull()
    expect(container.querySelector('.inferno-forge-rim')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Switch theme' })).toHaveTextContent('Inferno')
  })
})
