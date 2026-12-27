import { Suspense, lazy, useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import NavBar from './components/NavBar'
import PageHeader from './components/PageHeader'
import { uiEditor } from './data/uiEditor'
import Home from './pages/Home'
import Resume from './pages/Resume'
import SatelliteTool from './pages/SatelliteTool'
import { relocate } from './relocate/flag'
import { SATPOV_V2_ON, satpovV2 } from './satpov2/flag'

// Unlisted for now: not in the nav yet.
const Shop = lazy(() => import('./pages/Shop'))

// The UI Editor's page is a lazy chunk: it is requested only when /ui-editor is opened.
const UiEditor = lazy(() => import('./pages/UiEditor'))

// SatPOV v2 is behind a build-time flag (src/satpov2/flag.ts): with it off there is no route (the NotFound page shows) and the page's chunk is never requested.
const SatpovV2 = SATPOV_V2_ON ? lazy(() => import('./satpov2/SatpovV2Page')) : null

// (re)Locate is behind a build-time flag (src/relocate/flag.ts). The variable is read here, in full, so that the build replaces it
// with its value and, with the flag off, drops the import altogether: no chunk is emitted and there is no route.
const Relocate = import.meta.env.VITE_SHOW_RELOCATE === 'true' ? lazy(() => import('./relocate/RelocatePage')) : null

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function NotFound() {
  return (
    <main className="page">
      <div className="page-container is-scaled">
        <PageHeader title="Page not found">
          <Link to="/" className="btn btn-secondary not-found-back">
            Back home
          </Link>
        </PageHeader>
      </div>
    </main>
  )
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <NavBar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/resume" element={<Resume />} />
        <Route path="/satellite-conjunction-screening" element={<SatelliteTool />} />
        <Route
          path="/shop"
          element={
            <Suspense fallback={null}>
              <Shop />
            </Suspense>
          }
        />
        <Route
          path={uiEditor.route}
          element={
            <Suspense fallback={null}>
              <UiEditor />
            </Suspense>
          }
        />
        {SatpovV2 && (
          <Route
            path={satpovV2.route}
            element={
              <Suspense fallback={null}>
                <SatpovV2 />
              </Suspense>
            }
          />
        )}
        {Relocate && (
          <Route
            path={relocate.route}
            element={
              <Suspense fallback={null}>
                <Relocate />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<NotFound />} />
      </Routes>
      <footer className="site-footer page-container">
        <p>
          Build {__BUILD_COMMIT__}
          {__BUILD_ENV__ !== 'production' ? ` (${__BUILD_ENV__})` : ''}
        </p>
      </footer>
    </>
  )
}
