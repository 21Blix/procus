import {defineConfig, mergeConfig} from 'vite'
import baseConfig from '../vite.config'

export default mergeConfig(baseConfig, defineConfig({
  plugins: [{
    name: 'pages-html-redirect',
    configurePreviewServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url === '/index.html') {
          response.writeHead(308, {Location: '/'})
          response.end()
          return
        }
        next()
      })
    },
  }],
}))
