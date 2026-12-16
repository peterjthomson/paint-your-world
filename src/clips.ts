import { createElement, Download, Link, Play, Share2, X, Gamepad2 } from 'lucide'
import './style.css'
import './clips.css'

type Clip = { id: string; title: string; description: string; seconds: number }
const clips: Clip[] = [
  { seconds: 57.6, id: 'trailer', title: 'Full trailer', description: 'All six adventures in one film' },
  { seconds: 9.6, id: 'sky', title: 'Take to the skies', description: 'Roll over Devonport with Cheetah' },
  { seconds: 9.6, id: 'dive', title: 'Dive into the reef', description: 'Skydive into the sea with Penguin' },
  { seconds: 9.6, id: 'drive', title: 'Switch your ride', description: 'Race from street to sea with Tiger' },
  {
    seconds: 9.6,
    id: 'build',
    title: 'Build a castle',
    description: 'Turn a cottage into a castle with Fox',
  },
  {
    seconds: 9.6,
    id: 'garden',
    title: 'Grow a garden',
    description: 'Plant a flower arch with Cat and a puppy',
  },
  {
    seconds: 9.6,
    id: 'world',
    title: 'Explore the world',
    description: 'Fly from Auckland to Everest with Lemur',
  },
]
const stories: Clip[] = [
  {
    id: 'voice',
    seconds: 14.4,
    title: 'I made a game',
    description: 'How talking helped Isabelle build her world',
  },
  {
    id: 'helpers',
    seconds: 14.4,
    title: 'My two AI helpers',
    description: 'Tiger and Bear explain who did what',
  },
  { id: 'puppy', seconds: 16.8, title: 'How to adopt a puppy', description: 'Two ways to make a new friend' },
  {
    id: 'wings',
    seconds: 14.4,
    title: 'From garden to sky',
    description: 'Plant a garden, then fly over the rooftops',
  },
  { id: 'tour', seconds: 24, title: 'Explore with me', description: 'A trip from the reef to Everest' },
]
const element = <T extends HTMLElement = HTMLButtonElement>(id: string) => document.getElementById(id) as T
const cinema = element<HTMLDialogElement>('cinema')
const film = cinema.querySelector('video')!
const play = element('startClip')
const exit = element('leaveClips')
const playlist = element<HTMLDivElement>('playlist')
const copy = element('copyClip')
const download = element<HTMLAnchorElement>('downloadClip')
const share = element('sendClip')
const message = element<HTMLDivElement>('clipMessage')
const fallback = element<HTMLInputElement>('clipLink')
const gameTitle = document.title
const requested = new URLSearchParams(location.search).get('clip')
const shared = [...clips, ...stories].find((clip) => clip.id === requested)
function lengthLabel(clip: Clip) {
  const seconds = Math.round(clip.seconds)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

const mediaPath = (clip: Clip) => (stories.includes(clip) ? '/stories/' : '/clips/') + clip.id
let collection: Clip[]
let current: Clip
let pending: AbortController | undefined
let file: File | undefined
let gameLoaded = false

function loadGame() {
  void import('./main')
    .then(({ ready }) => ready)
    .then(() => {
      gameLoaded = true
      document.body.classList.remove('starting')
    })
}

function show(clip: Clip, autoplay = false) {
  pending?.abort()
  file = undefined
  share.disabled = false
  message.textContent = ''
  fallback.hidden = true
  current = clip
  document.title = clip.title + ' · ' + gameTitle
  const url = new URL(location.href)
  url.searchParams.set('clip', clip.id)
  history.replaceState(history.state, '', url)
  // A shared link should never include unrelated query parameters from a game session.
  fallback.value = new URL('?clip=' + clip.id, location.href).href
  film.controls = false
  play.hidden = false
  const path = mediaPath(clip)
  film.poster = path + '.jpg'
  film.src = download.href = path + '.mp4'
  download.download = 'create-and-explore-' + clip.id + '.mp4'
  film.setAttribute('aria-label', clip.description)
  element('clipInfo').textContent = clip.title + ' · ' + lengthLabel(clip)
  const choice = playlist.querySelectorAll('button')
  const selected = choice[collection.indexOf(clip)]
  for (const button of choice) button.setAttribute('aria-pressed', String(button === selected))
  selected.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  if (autoplay) play.click()
}

function open(clip: Clip) {
  const story = stories.includes(clip)
  const items = story ? stories : clips
  if (collection !== items) {
    collection = items
    cinema.classList.toggle('stories', story)
    element('cinemaTitle').textContent = story ? 'Creator Stories' : 'Game clips'
    element('storyByline').hidden = !story
    playlist.replaceChildren()
    for (const item of collection) {
      const button = document.createElement('button')
      const cover = new Image()
      cover.src = mediaPath(item) + '.jpg'
      cover.alt = ''
      const label = document.createElement('span')
      label.textContent = item.title
      const detail = document.createElement('small')
      detail.textContent = item.description
      label.append(detail)
      const duration = document.createElement('time')
      duration.textContent = lengthLabel(item)
      button.append(cover, label, duration)
      button.setAttribute('aria-label', item.title)
      button.onclick = () => show(item, true)
      playlist.append(button)
    }
    share.hidden = !navigator.canShare?.({ files: [new File([], 'test.mp4', { type: 'video/mp4' })] })
  }
  if (gameLoaded) {
    exit.replaceChildren(createElement(X))
    exit.setAttribute('aria-label', 'Close clips')
  } else {
    exit.replaceChildren(createElement(Gamepad2), 'Play game')
  }
  cinema.showModal()
  show(clip)
}

play.append(createElement(Play))
play.onclick = () => {
  film.play().catch(() => {
    if (film.paused && !film.error) play.hidden = false
  })
}
film.onplay = () => {
  play.hidden = true
  film.controls = true
}
film.onerror = () => {
  if (cinema.open) message.textContent = 'Video unavailable. Try Save MP4 or select another clip.'
}
copy.prepend(createElement(Link))
copy.onclick = async () => {
  const clip = current
  try {
    await navigator.clipboard.writeText(fallback.value)
    if (clip === current) message.textContent = 'Link copied!'
  } catch {
    fallback.hidden = false
    fallback.focus()
    fallback.select()
    message.textContent = 'Copy the selected link below.'
  }
}
download.prepend(createElement(Download))
share.prepend(createElement(Share2))
share.onclick = async () => {
  // Only fetch the full file on request. Some phones require a second tap
  // if the original user activation expires before the download finishes.
  const request = (pending = new AbortController())
  share.disabled = true
  try {
    if (!file) {
      message.textContent = 'Getting your video…'
      const response = await fetch(download.href, { signal: request.signal })
      if (!response.ok) throw new Error('Could not download video')
      const data = await response.blob()
      if (request.signal.aborted) return
      file = new File([data], download.download, { type: 'video/mp4' })
    }
    message.textContent = ''
    if (navigator.userActivation && !navigator.userActivation.isActive) {
      message.textContent = 'Ready! Tap Share video again.'
      return
    }
    await navigator.share({ title: document.title, files: [file] })
  } catch (error) {
    if (request.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) return
    message.textContent = 'Try Save MP4 to share from your device.'
  } finally {
    if (!request.signal.aborted) share.disabled = false
  }
}

exit.onclick = () => cinema.close()
cinema.onclose = () => {
  pending?.abort()
  file = undefined
  film.pause()
  film.removeAttribute('src')
  film.load()
  document.title = gameTitle
  const url = new URL(location.href)
  url.searchParams.delete('clip')
  history.replaceState(history.state, '', url)
  if (!gameLoaded) loadGame()
}
element('openClips').onclick = () => open(clips[0])
element('openStories').onclick = () => open(stories[0])
// Watching a link on a phone doesn't require WebGL, terrain or a game save.
if (shared) open(shared)
else loadGame()
