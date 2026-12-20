// A viewer video's state once iPhone's native video player closes
// (webkitendfullscreen). Pure; ViewerVideo.tsx passes it the <video>.

export type NativePlayerExit = {
  readonly paused: boolean
  readonly ended: boolean
}

export type SlideState = 'playing' | 'paused' | 'poster'

export const afterNativePlayer = ({
  paused,
  ended
}: NativePlayerExit): SlideState => {
  if (ended) return 'poster'
  return paused ? 'paused' : 'playing'
}
