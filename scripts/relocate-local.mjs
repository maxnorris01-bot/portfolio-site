// (re)Locate with every packed city, on this machine:
//   npm run relocate:local          (run `make page-data` in the pipeline repository first)
// Serves the site with the flag on, and the pipeline's upload folder where the page looks when no data address is set.
// RELOCATE_DATA_DIR names another folder.
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

export const dataDir = () => resolve(process.env.RELOCATE_DATA_DIR || fileURLToPath(new URL('../../relocate/upload', import.meta.url)))

/** A started dev server with the flag on and the city files served from the folder. */
export async function serveRelocate(options = {}) {
  const dir = dataDir()
  if (!existsSync(join(dir, 'cities.json'))) throw new Error(`no city list in ${dir}: run \`make page-data\` in the pipeline repository, or set RELOCATE_DATA_DIR`)
  process.env.VITE_SHOW_RELOCATE = 'true'
  process.env.VITE_RELOCATE_DATA_URL = ''
  const server = await createServer({
    server: { host: '127.0.0.1', ...options },
    logLevel: 'warn',
    plugins: [
      {
        name: 'relocate-local-data',
        configureServer({ middlewares }) {
          middlewares.use('/data/relocate', (req, res) => {
            const name = /^\/([a-z0-9_]+\.json)(\?.*)?$/.exec(req.url ?? '')?.[1]
            if (!name || !existsSync(join(dir, name))) {
              res.statusCode = 404
              return res.end('not found')
            }
            res.setHeader('Content-Type', 'application/json')
            res.end(readFileSync(join(dir, name)))
          })
        },
      },
    ],
  })
  await server.listen()
  return server
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await serveRelocate()
  console.log(`(re)Locate: http://127.0.0.1:${server.httpServer.address().port}/relocate   (data from ${dataDir()})`)
}
