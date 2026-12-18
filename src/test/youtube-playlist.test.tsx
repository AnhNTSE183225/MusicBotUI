import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import * as api from '@/lib/api'
import { isYouTubePlaylistUrl, cleanPlaylistUrl, stripPlaylistFromUrl, isYouTubeUrl, extractYouTubeUrlFromDataTransfer } from '@/lib/youtube'
import { PlaylistModal } from '@/components/PlaylistModal'
import { Route } from '@/routes/index'

class MockEventSource {
  static instances: MockEventSource[] = []
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: (() => void) | null = null
  url: string

  constructor(url: string) {
    this.url = url
    MockEventSource.instances.push(this)
  }

  emit(data: Record<string, unknown>) {
    if (this.onmessage) {
      this.onmessage({ data: JSON.stringify(data) })
    }
  }

  close() {}
}

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  return {
    ...actual,
    checkAuth: vi.fn(),
    getGuilds: vi.fn(),
    getStreamUrl: vi.fn().mockResolvedValue('http://localhost:8000/api/stream/guild1'),
    getLyrics: vi.fn().mockResolvedValue({ lyrics: null }),
    getAIAutoQueue: vi.fn().mockResolvedValue({ enabled: false, prompt: '', count: 5, threshold: 2 }),
    setAIAutoQueue: vi.fn().mockResolvedValue({ status: 'ok' }),
    getSchedule: vi.fn().mockResolvedValue({ events: [], members: [], channels: [] }),
    getGeminiKeys: vi.fn().mockResolvedValue({ keys: [] }),
    previewPlaylist: vi.fn(),
    addPlaylist: vi.fn(),
    addSong: vi.fn(),
  }
})

describe('YouTube Playlist Detection Utility', () => {
  it('correctly detects various YouTube playlist URL formats', () => {
    // Standard playlist
    expect(isYouTubePlaylistUrl('https://www.youtube.com/playlist?list=PLrAlGndGk_3fFm_H4P-uO_T4tXGfW2nC3')).toBe(true)
    // Short domain
    expect(isYouTubePlaylistUrl('https://youtube.com/playlist?list=PL12345')).toBe(true)
    // YouTube Music
    expect(isYouTubePlaylistUrl('https://music.youtube.com/playlist?list=PLrAlGndGk_3fFm_H4P-uO_T4tXGfW2nC3')).toBe(true)
    // Video in a playlist
    expect(isYouTubePlaylistUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLrAlGndGk_3fFm_H4P-uO_T4tXGfW2nC3')).toBe(true)
    // Short link with list
    expect(isYouTubePlaylistUrl('https://youtu.be/dQw4w9WgXcQ?list=PLrAlGndGk_3fFm_H4P-uO_T4tXGfW2nC3')).toBe(true)
    // Mix / radio
    expect(isYouTubePlaylistUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDdQw4w9WgXcQ')).toBe(true)
  })

  it('rejects non-playlist URLs, private lists, and plain queries', () => {
    // Single video without list
    expect(isYouTubePlaylistUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(false)
    // Private Liked Videos
    expect(isYouTubePlaylistUrl('https://www.youtube.com/playlist?list=LL')).toBe(false)
    // Private Watch Later
    expect(isYouTubePlaylistUrl('https://www.youtube.com/playlist?list=WL')).toBe(false)
    // Plain text search query
    expect(isYouTubePlaylistUrl('lofi hip hop radio')).toBe(false)
    // Non-youtube URL with list param
    expect(isYouTubePlaylistUrl('https://example.com/playlist?list=123')).toBe(false)
    // Empty / whitespace
    expect(isYouTubePlaylistUrl('')).toBe(false)
    expect(isYouTubePlaylistUrl('   ')).toBe(false)
  })

  it('cleans playlist URLs to canonical format', () => {
    expect(cleanPlaylistUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL12345')).toBe('https://www.youtube.com/playlist?list=PL12345')
    expect(cleanPlaylistUrl('https://www.youtube.com/watch?v=abc&list=RDabc')).toBe('https://www.youtube.com/watch?v=abc&list=RDabc')
  })

  it('strips playlist parameters when extracting single video URL', () => {
    expect(stripPlaylistFromUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL12345&index=3')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(stripPlaylistFromUrl('https://youtu.be/dQw4w9WgXcQ?list=RDdQw4w9WgXcQ')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(stripPlaylistFromUrl('lofi hip hop radio')).toBe('lofi hip hop radio')
  })
  it('detects valid YouTube and YouTube Music URLs', () => {
    expect(isYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(true)
    expect(isYouTubeUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(true)
    expect(isYouTubeUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(true)
    expect(isYouTubeUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(true)
    expect(isYouTubeUrl('https://youtube.com/shorts/dQw4w9WgXcQ')).toBe(true)
    expect(isYouTubeUrl('https://spotify.com/track/123')).toBe(false)
    expect(isYouTubeUrl('random search query')).toBe(false)
  })

  it('extracts YouTube URLs from various DataTransfer formats', () => {
    // uri-list format
    const uriTransfer = {
      getData: (type: string) => type === 'text/uri-list' ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ\n' : ''
    } as unknown as DataTransfer
    expect(extractYouTubeUrlFromDataTransfer(uriTransfer)).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')

    // plain text format with surrounding text
    const plainTransfer = {
      getData: (type: string) => type === 'text/plain' ? 'Check this out: https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RD123 cool' : ''
    } as unknown as DataTransfer
    expect(extractYouTubeUrlFromDataTransfer(plainTransfer)).toBe('https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RD123')

    // html anchor format
    const htmlTransfer = {
      getData: (type: string) => type === 'text/html' ? '<a href="https://youtu.be/dQw4w9WgXcQ">Video</a>' : ''
    } as unknown as DataTransfer
    expect(extractYouTubeUrlFromDataTransfer(htmlTransfer)).toBe('https://youtu.be/dQw4w9WgXcQ')
  })
});

describe('PlaylistModal Component', () => {
  const mockPreviewData: api.PlaylistPreviewResponse = {
    title: 'Top Hits 2026',
    uploader: 'Cool Channel',
    thumbnail: 'https://i.ytimg.com/vi/123/maxresdefault.jpg',
    total_tracks: 15,
    tracks: Array.from({ length: 15 }, (_, i) => ({
      index: i + 1,
      id: `track-${i + 1}`,
      title: `Song Number ${i + 1}`,
      artist: `Artist ${i + 1}`,
      duration: 180 + i * 10,
      url: `https://www.youtube.com/watch?v=track-${i + 1}`,
      thumbnail: `https://i.ytimg.com/vi/track-${i + 1}/hqdefault.jpg`,
    })),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders modal when open and fetches playlist preview', async () => {
    vi.mocked(api.previewPlaylist).mockResolvedValue(mockPreviewData)

    render(
      <PlaylistModal
        open={true}
        onOpenChange={() => {}}
        currentGuildId="guild1"
        isVoiceConnected={true}
        initialUrl="https://www.youtube.com/playlist?list=PL12345"
      />
    )

    await waitFor(() => {
      expect(api.previewPlaylist).toHaveBeenCalledWith('guild1', 'https://www.youtube.com/playlist?list=PL12345')
    })

    // Verify preview card shows playlist title and total songs
    await waitFor(() => {
      expect(screen.getByText('Top Hits 2026')).toBeInTheDocument()
      expect(screen.getByText('15 songs')).toBeInTheDocument()
      expect(screen.getByText('Song Number 1')).toBeInTheDocument()
      expect(screen.getByText('Song Number 15')).toBeInTheDocument()
    })
  })

  it('allows range selection (from song to song) and calculates selected count', async () => {
    vi.mocked(api.previewPlaylist).mockResolvedValue(mockPreviewData)

    render(
      <PlaylistModal
        open={true}
        onOpenChange={() => {}}
        currentGuildId="guild1"
        isVoiceConnected={true}
        initialUrl="https://www.youtube.com/playlist?list=PL12345"
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Top Hits 2026')).toBeInTheDocument()
    })

    // Initially all 15 songs selected (1 to 15)
    expect(screen.getByText('15 tracks selected (#1 to #15)')).toBeInTheDocument()

    // Test preset "First 10"
    const first10Btn = screen.getByRole('button', { name: /First 10/i })
    fireEvent.click(first10Btn)

    expect(screen.getByText('10 tracks selected (#1 to #10)')).toBeInTheDocument()

    // Test changing "From song" input to 3 and "To song" to 7
    const fromInput = screen.getByLabelText(/From song:/i)
    const toInput = screen.getByLabelText(/To song:/i)

    fireEvent.change(fromInput, { target: { value: '3' } })
    fireEvent.change(toInput, { target: { value: '7' } })

    expect(screen.getByText('5 tracks selected (#3 to #7)')).toBeInTheDocument()
  })

  it('submits selected slice of tracks to addPlaylist when Add button is clicked', async () => {
    vi.mocked(api.previewPlaylist).mockResolvedValue(mockPreviewData)
    vi.mocked(api.addPlaylist).mockResolvedValue({
      status: 'success',
      added_count: 5,
      playlist_title: 'Top Hits 2026',
    })

    const onSuccess = vi.fn()
    const onOpenChange = vi.fn()

    render(
      <PlaylistModal
        open={true}
        onOpenChange={onOpenChange}
        currentGuildId="guild1"
        isVoiceConnected={true}
        initialUrl="https://www.youtube.com/playlist?list=PL12345"
        onSuccess={onSuccess}
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Top Hits 2026')).toBeInTheDocument()
    })

    // Set range from 3 to 7
    const fromInput = screen.getByLabelText(/From song:/i)
    const toInput = screen.getByLabelText(/To song:/i)
    fireEvent.change(fromInput, { target: { value: '3' } })
    fireEvent.change(toInput, { target: { value: '7' } })

    const addBtn = screen.getByRole('button', { name: /Add 5 songs/i })
    fireEvent.click(addBtn)

    await waitFor(() => {
      expect(api.addPlaylist).toHaveBeenCalledWith('guild1', {
        title: 'Top Hits 2026',
        start_index: 3,
        end_index: 7,
        tracks: expect.arrayContaining([
          expect.objectContaining({ title: 'Song Number 3' }),
          expect.objectContaining({ title: 'Song Number 7' }),
        ]),
      })
      expect(onSuccess).toHaveBeenCalledWith(5, 'Top Hits 2026')
      expect(onOpenChange).toHaveBeenCalledWith(false)
    })
  })

  it('loads first 20 tracks and fetches next page when Load more button is clicked', async () => {
    const firstPage: api.PlaylistPreviewResponse = {
      title: 'Mix - Endless Radio',
      uploader: 'YouTube Mix',
      thumbnail: '',
      total_tracks: 20,
      offset: 0,
      has_more: true,
      tracks: Array.from({ length: 20 }, (_, i) => ({
        index: i + 1,
        id: `mix-${i + 1}`,
        title: `Mix Track ${i + 1}`,
        artist: 'Artist',
        duration: 180,
        url: `https://www.youtube.com/watch?v=mix-${i + 1}`,
        thumbnail: '',
      })),
    }

    const secondPage: api.PlaylistPreviewResponse = {
      title: 'Mix - Endless Radio',
      uploader: 'YouTube Mix',
      thumbnail: '',
      total_tracks: 25,
      offset: 20,
      has_more: false,
      tracks: Array.from({ length: 5 }, (_, i) => ({
        index: 21 + i,
        id: `mix-${21 + i}`,
        title: `Mix Track ${21 + i}`,
        artist: 'Artist',
        duration: 180,
        url: `https://www.youtube.com/watch?v=mix-${21 + i}`,
        thumbnail: '',
      })),
    }

    vi.mocked(api.previewPlaylist)
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce(secondPage)

    render(
      <PlaylistModal
        open={true}
        onOpenChange={() => {}}
        currentGuildId="guild1"
        isVoiceConnected={true}
        initialUrl="https://www.youtube.com/watch?v=Nn1IeHL5DHY&list=RDNn1IeHL5DHY&start_radio=1"
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Mix Track 20')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Load more \(next 20\)/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /Load more \(next 20\)/i }))

    await waitFor(() => {
      expect(api.previewPlaylist).toHaveBeenNthCalledWith(
        2,
        'guild1',
        'https://www.youtube.com/watch?v=Nn1IeHL5DHY&list=RDNn1IeHL5DHY&start_radio=1',
        { offset: 20, limit: 20 }
      )
      expect(screen.getByText('Mix Track 25')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Load more \(next 20\)/i })).not.toBeInTheDocument()
    })
  })
})

describe('UI Integration & Dedicated Playlist Button vs Normal Paste', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    MockEventSource.instances = []
    globalThis.EventSource = MockEventSource as unknown as typeof EventSource

    vi.mocked(api.checkAuth).mockResolvedValue({ id: '12345', username: 'TestUser', avatar: null })
    vi.mocked(api.getAIAutoQueue).mockResolvedValue({ enabled: false, prompt: '', count: 5, threshold: 2 })
    vi.mocked(api.getGuilds).mockResolvedValue({
      guilds: [
        {
          id: 'guild1',
          name: 'Music Server',
          channel_id: 'vc1',
          channel_name: 'listening-room',
          bot_connected: true,
        },
      ],
    })
  })

  it('detects playlist of URL when clicking the dedicated Add playlist button', async () => {
    const Component = Route.options.component!
    render(<Component />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Add playlist/i })).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText(/Paste a link or search for a song/i)
    fireEvent.change(searchInput, {
      target: { value: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLrAlGndGk_3fFm_H4P-uO_T4tXGfW2nC3' },
    })

    // Click dedicated playlist button detects playlist and opens modal
    const playlistBtn = screen.getByRole('button', { name: /Add playlist/i })
    fireEvent.click(playlistBtn)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Add YouTube Playlist/i })).toBeInTheDocument()
      expect(api.previewPlaylist).toHaveBeenCalledWith(
        'guild1',
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLrAlGndGk_3fFm_H4P-uO_T4tXGfW2nC3'
      )
    })
  })

  it('ignores playlist and adds single song on normal paste/submit', async () => {
    vi.mocked(api.addSong).mockResolvedValue({ status: 'ok' })
    const Component = Route.options.component!
    render(<Component />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Add to queue/i })).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText(/Paste a link or search for a song/i)
    const addBtn = screen.getByRole('button', { name: /Add to queue/i })

    // User pastes a YouTube video URL with a playlist parameter
    fireEvent.change(searchInput, {
      target: { value: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLrAlGndGk_3fFm_H4P-uO_T4tXGfW2nC3' },
    })

    // User submits normally
    fireEvent.click(addBtn)

    // Should strip playlist param and call addSong with single video URL, without opening PlaylistModal
    await waitFor(() => {
      expect(api.addSong).toHaveBeenCalledWith('guild1', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    })
    expect(api.previewPlaylist).not.toHaveBeenCalled()
  })

  it('clamps playback position to track duration when server position exceeds total duration (e.g. 3:30 vs 3:16)', async () => {
    const Component = Route.options.component!
    render(<Component />)

    await waitFor(() => {
      expect(MockEventSource.instances.length).toBeGreaterThan(0)
    })

    const es = MockEventSource.instances[0]
    es.emit({
      current: {
        title: 'Choke',
        artist: 'I DONT KNOW HOW BUT THEY FOUND ME',
        duration: 196, // 3:16
        requester_name: 'dhthao_0814',
        source: 'discord',
      },
      queue: [],
      playing: true,
      paused: false,
      stopped: false,
      position: 210, // 3:30 reported
      loop_mode: 'off',
      is_voice_connected: true,
    })

    await waitFor(() => {
      expect(screen.getByText('Choke')).toBeInTheDocument()
      // Both current time and total duration should display 3:16 (clamped), never 3:30
      expect(screen.queryByText('3:30')).not.toBeInTheDocument()
      expect(screen.getAllByText('3:16').length).toBeGreaterThanOrEqual(2)
    })
  })
  it('displays drag overlay on window dragenter and adds dropped YouTube link to queue', async () => {
    vi.mocked(api.addSong).mockResolvedValue({ status: 'ok' })
    const Component = Route.options.component!
    render(<Component />)

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Paste a link or search for a song/i)).toBeInTheDocument()
    })

    // Simulate dragenter with a link
    fireEvent.dragEnter(window, {
      dataTransfer: {
        types: ['text/uri-list', 'text/plain']
      }
    })

    // Drag overlay should be visible
    await waitFor(() => {
      expect(screen.getByRole('region', { name: /Drop YouTube link to queue/i })).toBeInTheDocument()
      expect(screen.getByText(/Drop YouTube link here/i)).toBeInTheDocument()
    })

    // Simulate dropping a YouTube URL with a playlist attached
    fireEvent.drop(window, {
      dataTransfer: {
        getData: (format: string) => format === 'text/uri-list' ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL12345' : ''
      }
    })

    // Overlay should disappear and song should be queued with stripped playlist param
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: /Drop YouTube link to queue/i })).not.toBeInTheDocument()
      expect(api.addSong).toHaveBeenCalledWith('guild1', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
      expect(screen.getByText('Added to queue')).toBeInTheDocument()
    })
  })

  it('cancels drag overlay on Escape key press', async () => {
    const Component = Route.options.component!
    render(<Component />)

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Paste a link or search for a song/i)).toBeInTheDocument()
    })

    // Simulate dragenter
    fireEvent.dragEnter(window, {
      dataTransfer: { types: ['text/uri-list'] }
    })

    await waitFor(() => {
      expect(screen.getByRole('region', { name: /Drop YouTube link to queue/i })).toBeInTheDocument()
    })

    // Press Escape
    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => {
      expect(screen.queryByRole('region', { name: /Drop YouTube link to queue/i })).not.toBeInTheDocument()
    })
  })

  it('shows processing acknowledgment and prevents duplicate addSong calls while request is in flight', async () => {
    let resolveAdd!: (val: api.ControlActionResponse) => void
    vi.mocked(api.addSong).mockImplementation(
      () => new Promise(resolve => { resolveAdd = resolve })
    )

    const Component = Route.options.component!
    render(<Component />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Add to queue/i })).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText(/Paste a link or search for a song/i) as HTMLInputElement
    const addBtn = screen.getByRole('button', { name: /Add to queue/i })

    fireEvent.change(searchInput, {
      target: { value: 'https://www.youtube.com/watch?v=XUrmskUYoas' },
    })

    // First submit
    fireEvent.click(addBtn)

    await waitFor(() => {
      expect(addBtn).toBeDisabled()
      expect(addBtn).toHaveAttribute('aria-busy', 'true')
      expect(searchInput).toBeDisabled()
      expect(screen.getByText(/Adding song to queue/i).closest('[role="status"]')).toBeInTheDocument()
    })

    // Attempt spam clicks/submits while request is still pending
    fireEvent.click(addBtn)
    fireEvent.submit(searchInput.closest('form')!)
    expect(api.addSong).toHaveBeenCalledTimes(1)

    // Complete request -> UI re-enables and clears input
    resolveAdd({ status: 'success' })

    await waitFor(() => {
      expect(screen.queryByText(/Adding song to queue/i)).not.toBeInTheDocument()
      expect(searchInput).not.toBeDisabled()
      expect(searchInput.value).toBe('')
      expect(screen.getByText('Added to queue')).toBeInTheDocument()
    })
  })

  it('displays unavailable video alert on addSong failure and Unavailable badge from SSE playback_error', async () => {
    vi.mocked(api.addSong).mockRejectedValueOnce(
      new Error("'Face Like Me' is unavailable or having issues: All YouTube stream sources failed.")
    )

    const Component = Route.options.component!
    render(<Component />)

    await waitFor(() => {
      expect(MockEventSource.instances.length).toBeGreaterThan(0)
    })

    const searchInput = screen.getByPlaceholderText(/Paste a link or search for a song/i) as HTMLInputElement
    const addBtn = screen.getByRole('button', { name: /Add to queue/i })

    fireEvent.change(searchInput, {
      target: { value: 'https://www.youtube.com/watch?v=lBD-EDl_4WA' },
    })
    fireEvent.click(addBtn)

    await waitFor(() => {
      const alert = screen.getByRole('alert')
      expect(alert).toHaveTextContent(/Video unavailable or playback error/i)
      expect(alert).toHaveTextContent(/All YouTube stream sources failed/i)
    })

    // Dismiss alert
    fireEvent.click(screen.getByRole('button', { name: /Dismiss playback error/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    // Emit SSE snapshot with playback_error and failing queue track
    const es = MockEventSource.instances[0]
    es.emit({
      status: 'idle',
      bot_connected: true,
      current: null,
      queue_index: 0,
      playback_error: "'Face Like Me' is unavailable or having issues: HTTP 403",
      queue: [
        {
          title: 'Face Like Me',
          artist: 'Artist',
          duration: 104,
          requester_name: 'Tester',
          error: 'All YouTube stream sources failed (HTTP 403)',
        },
      ],
    })

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Face Like Me/i)
      expect(screen.getByText('Unavailable')).toBeInTheDocument()
      expect(screen.getByText(/All YouTube stream sources failed \(HTTP 403\)/i)).toBeInTheDocument()
    })
  })
});
