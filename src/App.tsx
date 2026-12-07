import { useEffect } from 'react'
import Intro from '@/components/Intro'
import Masthead from '@/components/Masthead'
import MatchStory from '@/components/MatchStory'
import Footage from '@/components/Footage'
import CrewPasses from '@/components/CrewPasses'
import Handback from '@/components/Handback'
import { FieldTicket, Footer } from '@/components/FieldTicket'
import { startSmoothScroll, stopSmoothScroll } from '@/lib/scroll'

export default function App() {
  useEffect(() => {
    startSmoothScroll()
    return stopSmoothScroll
  }, [])

  return (
    <>
      <Intro />
      <div id="top" />
      <Masthead />
      <main id="content" tabIndex={-1}>
        <MatchStory />
        <Footage />
        <CrewPasses />
        <Handback />
        <FieldTicket />
      </main>
      <Footer />
    </>
  )
}
