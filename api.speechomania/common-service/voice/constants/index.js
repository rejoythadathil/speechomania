export const VOICE_SETTINGS = {
  stability: 0.4,
  similarity_boost: 0.75,
  style: 0.45,
  use_speaker_boost: true,
  speed: 0.95
}

export const VOICE_STYLES = {
  lively: {
    stability: 0.25,
    similarity_boost: 0.75,
    style: 0.8,
    use_speaker_boost: true,
    speed: 0.95
  }
}

export const settingsFor = (style) => VOICE_STYLES[style] ?? VOICE_SETTINGS

export const ELEVENLABS_URL = 'https://api.elevenlabs.io/v1/text-to-speech'

export const OUTPUT_FORMAT = 'mp3_44100_64'

export const SMALL_BITRATE = 64000

export const SHRINK_ABOVE = 72000

export const MAX_LENGTH_CHANGE = 0.06

export const AUDIO_FOLDER = 'audio'

export const LIBRARY_FOLDER = 'library/voices'

export const UNKNOWN_VOICE = 'unknown'

export const LEGACY_KEY = /^audio\/([0-9a-f]{24})\.mp3$/

export const CREDITS_PER_CHARACTER = 0.5

export const GENERATED_ACTION = 'voice.generated'
