import { defineConfig } from 'vite'

// Keep the engine cacheable across changes to the game and its artwork.
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'atlas-cities', test: /cities\.tsv/ },
            { name: 'three-core', test: /three[\\/]build[\\/]three\.core\.js/ },
            { name: 'three-renderer', test: /three[\\/]build[\\/]three\.module\.js/ },
          ],
        },
      },
    },
  },
})
