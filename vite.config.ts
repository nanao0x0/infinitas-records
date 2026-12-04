import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { siteMetadata } from './siteMetadata.ts'
import { snapshotCacheVersion } from './snapshotCacheVersion.ts'

export default defineConfig(({ mode }) => {
  const { VITE_SITE_URL, VITE_GTM_ID } = loadEnv(mode, process.cwd(), ['VITE_SITE_URL', 'VITE_GTM_ID'])
  const siteUrl = VITE_SITE_URL ? new URL('/', VITE_SITE_URL) : undefined
  if (siteUrl && siteUrl.protocol !== 'https:' && siteUrl.protocol !== 'http:') {
    throw new Error('VITE_SITE_URL must be an HTTP or HTTPS URL.')
  }
  if (VITE_GTM_ID && !/^GTM-[A-Z0-9]+$/.test(VITE_GTM_ID)) {
    throw new Error('VITE_GTM_ID must be a Google Tag Manager container ID starting with GTM-.')
  }

  return {
    define: { __DASHBOARD_CACHE_VERSION__: JSON.stringify(snapshotCacheVersion(process.cwd())) },
    plugins: [
      react(),
      tailwindcss(),
      siteMetadata(siteUrl),
      {
        name: 'google-tag-manager',
        transformIndexHtml(html) {
          const head = VITE_GTM_ID ? `<script>
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    </script>
    <script async src="https://www.googletagmanager.com/gtm.js?id=${VITE_GTM_ID}"></script>` : ''
          const body = VITE_GTM_ID ? `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${VITE_GTM_ID}" height="0" width="0" style="display:none;visibility:hidden" title="Google Tag Manager"></iframe></noscript>` : ''

          return html.replace('<!-- gtm-head -->', head).replace('<!-- gtm-body -->', body)
        },
      },
    ],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [{
              name: 'react-runtime',
              test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
              includeDependenciesRecursively: false,
            }],
          },
        },
      },
    },
  }
})
