import { ImageResponse } from 'next/og'
import { SITE_NAME } from '@/constants'
import { lightColours } from '@/theme/colours'
import { SHARE_IMAGE } from './shareImage'

export const alt = SHARE_IMAGE.alt
export const size = {
  width: SHARE_IMAGE.width,
  height: SHARE_IMAGE.height
}
export const contentType = 'image/png'

const niconneTtf = async () => {
  const css = await (
    await fetch(
      `https://fonts.googleapis.com/css2?family=Niconne&text=${encodeURIComponent(SITE_NAME)}`
    )
  ).text()
  const url = css.match(
    /src: url\((.+?)\) format\('truetype'\)/
  )?.[1]
  if (!url) throw new Error('Niconne TTF URL not found')
  return (await fetch(url)).arrayBuffer()
}

const LOZENGES = [
  lightColours.cyan,
  lightColours.magenta,
  lightColours.yellow
]

export default async function Image() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 56,
        background: lightColours.paper,
        color: lightColours.ink
      }}
    >
      <div style={{ fontFamily: 'Niconne', fontSize: 180 }}>
        {SITE_NAME}
      </div>
      <div style={{ display: 'flex', gap: 40 }}>
        {LOZENGES.map((colour) => (
          <div
            key={colour}
            style={{
              width: 28,
              height: 28,
              background: colour,
              transform: 'rotate(45deg)'
            }}
          />
        ))}
      </div>
    </div>,
    {
      ...size,
      fonts: [
        {
          name: 'Niconne',
          data: await niconneTtf(),
          style: 'normal',
          weight: 400
        }
      ]
    }
  )
}
