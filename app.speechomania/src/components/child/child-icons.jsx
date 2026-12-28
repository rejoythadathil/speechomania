import { ART } from './art.jsx'

function picture(name) {
  return function Icon({ size = 24, className }) {
    return (
      <img
        className={className}
        src={ART[name]}
        width={size}
        height={size}
        alt=""
        draggable="false"
      />
    )
  }
}

export const GrownUpIcon = picture('locked')

export const SayAgainIcon = picture('sound-on')

export const MuteIcon = picture('sound-off')

export const BreakIcon = picture('pause')

export const NextIcon = picture('arrow-right')

export const BackIcon = picture('arrow-left')

export const SearchIcon = picture('magnifier')
