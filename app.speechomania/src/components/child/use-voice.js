import { useCallback, useEffect, useRef, useState } from 'react'

const VOLUME = { normal: 1, quiet: 0.5 }

export function estimateWords(text) {
  let time = 0.1
  const words = text
    .trim()
    .split(/\s+/)
    .map((word) => {
      const start = time
      const end = start + 0.14 + word.replace(/[^\p{L}\p{N}]/gu, '').length * 0.068
      time = end + (/[.!?]$/.test(word) ? 0.38 : 0.06)
      return { word, start, end }
    })
  return { words, duration: time }
}

const SAFETY_SECONDS = 2
const PLAYBACK_RATE = 0.85
const FEMALE = /samantha|ava|allison|susan|zira|aria|jenny|female|google us english/i

export function deviceVoice(voices) {
  const american = voices.filter((voice) => voice.lang.replace('_', '-') === 'en-US')
  return american.find((voice) => FEMALE.test(voice.name)) ?? american[0] ?? null
}

const KEEP_PRELOADED = 40
const preloaded = new Map()

export function audioUrls(value, found = new Set()) {
  if (Array.isArray(value)) value.forEach((item) => audioUrls(item, found))
  else if (value && typeof value === 'object') {
    if (typeof value.url === 'string' && /\.mp3(\?|$)/.test(value.url)) found.add(value.url)
    Object.values(value).forEach((item) => audioUrls(item, found))
  }
  return found
}

export function preloadAudio(urls) {
  for (const url of urls) {
    if (preloaded.has(url)) continue
    const audio = new Audio()
    audio.preload = 'auto'
    audio.src = url
    preloaded.set(url, audio)
    if (preloaded.size > KEEP_PRELOADED) preloaded.delete(preloaded.keys().next().value)
  }
}

function audioFor(url) {
  const ready = preloaded.get(url)
  if (!ready || ready.error) {
    preloaded.delete(url)
    return new Audio(url)
  }
  ready.currentTime = 0
  return ready
}

function speakOnDevice(text, level) {
  if (!('speechSynthesis' in window)) return
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  utterance.voice = deviceVoice(window.speechSynthesis.getVoices())
  utterance.rate = PLAYBACK_RATE
  utterance.pitch = 1.2
  utterance.volume = VOLUME[level] ?? 1
  window.speechSynthesis.speak(utterance)
}

export function useVoice({ sound = 'normal', muted = false }) {
  const [line, setLine] = useState({ text: '', index: -1 })
  const playing = useRef(null)
  const last = useRef(null)
  const settings = useRef({ sound, silent: muted || sound === 'off' })

  useEffect(() => {
    settings.current = { sound, silent: muted || sound === 'off' }
    const current = playing.current
    if (!settings.current.silent || !current) return
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    if (current.audio) {
      const time = current.audio.currentTime
      current.audio.onended = null
      current.audio.pause()
      current.audio = null
      current.started = performance.now() - time * 1000
    }
  }, [muted, sound])

  const stop = useCallback(() => {
    const current = playing.current
    playing.current = null
    if (!current) return
    cancelAnimationFrame(current.frame)
    clearTimeout(current.safety)
    current.audio?.pause()
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    current.finish()
  }, [])

  const speak = useCallback(
    (source) => {
      stop()
      last.current = source
      const { silent, sound: level } = settings.current
      const text = typeof source === 'string' ? source : source.text
      const audio = typeof source === 'string' ? null : source.audio
      const timing = audio?.words?.length ? audio : estimateWords(text)
      let finish
      const done = new Promise((resolve) => (finish = resolve))
      const current = { frame: 0, audio: null, started: performance.now(), finish }
      playing.current = current
      setLine({ text, index: -1 })

      const clock = () =>
        current.audio ? current.audio.currentTime : (performance.now() - current.started) / 1000
      const end = () => {
        if (playing.current !== current) return
        playing.current = null
        cancelAnimationFrame(current.frame)
        clearTimeout(current.safety)
        setLine((value) => ({ ...value, index: -1 }))
        finish()
      }
      const tick = () => {
        const time = clock()
        let index = -1
        timing.words.forEach((word, position) => {
          if (time >= word.start) index = position
        })
        if (index >= 0 && time > timing.words[index].end + 0.3) index = -1
        setLine((value) => (value.index === index ? value : { ...value, index }))
        if (!current.audio && time >= timing.duration) return end()
        current.frame = requestAnimationFrame(tick)
      }
      const withoutRecording = (onDevice) => {
        if (playing.current !== current || !current.audio) return
        current.audio.onended = null
        current.audio.onerror = null
        current.audio = null
        current.started = performance.now()
        if (onDevice) speakOnDevice(text, level)
      }

      if (!silent && audio?.url) {
        current.audio = audioFor(audio.url)
        current.audio.volume = VOLUME[level] ?? 1
        current.audio.playbackRate = PLAYBACK_RATE
        current.audio.onended = end
        current.audio.onerror = () => withoutRecording(true)
        current.audio.play().catch((error) => withoutRecording(error?.name !== 'NotAllowedError'))
      } else if (!silent) {
        speakOnDevice(text, level)
      }
      current.frame = requestAnimationFrame(tick)
      current.safety = setTimeout(end, (timing.duration / PLAYBACK_RATE + SAFETY_SECONDS) * 1000)
      return done
    },
    [stop]
  )

  useEffect(() => stop, [stop])

  const replay = useCallback(
    () => (last.current ? speak(last.current) : Promise.resolve()),
    [speak]
  )

  return { speak, stop, replay, text: line.text, wordIndex: line.index }
}
