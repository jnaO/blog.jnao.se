import { SITE_DESCRIPTION, SITE_NAME } from '@/constants'

export default function Home() {
  return (
    <main>
      <h1>{SITE_NAME}</h1>
      <p>{SITE_DESCRIPTION}</p>
    </main>
  )
}
