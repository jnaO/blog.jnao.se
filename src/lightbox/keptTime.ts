// The viewer video's playback position for the article. Pure;
// ViewerVideo.tsx passes it the <video>.

export type PlayedMedia = {
  readonly played: { readonly length: number }
  readonly currentTime: number
  readonly ended: boolean
}

// Seconds to write back to the article: undefined for a video never
// played, 0 once it has ended.
export const keptTime = (media: PlayedMedia) => {
  if (media.played.length === 0) return undefined
  return media.ended ? 0 : media.currentTime
}
