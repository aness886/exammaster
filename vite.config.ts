import { vlyPlugin } from "@vly-ai/integrations";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  // The Vly plugin only makes sense inside the Freebuff preview runtime
  // (it injects the VlyToolbar). It is skipped for production/CI builds so
  // the project can be deployed to a normal host like Vercel.
  const useVly = process.env.VLY_PREVIEW === "true";

  return {
    plugins: [vlyPlugin(), react(), ...(useVly ? [] : []), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
      // Force a single copy of React across all packages.
      // Without this, duplicate React copies trigger "Invalid hook call".
      dedupe: ["react", "react/jsx-runtime", "react-dom", "react-dom/client"],
    },
    define: command === "serve" ? {} : {},
    build: {
      // Source maps for readable production stack traces.
      sourcemap: true,
      rollupOptions: {
        output: {
          // Manual chunk splitting for better caching and lazy loading
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router'],
            'convex-vendor': ['convex'],
            // Large UI library chunks
            'radix-ui': [
              '@radix-ui/react-accordion',
              '@radix-ui/react-alert-dialog',
              '@radix-ui/react-aspect-ratio',
              '@radix-ui/react-avatar',
              '@radix-ui/react-checkbox',
              '@radix-ui/react-collapsible',
              '@radix-ui/react-context-menu',
              '@radix-ui/react-dialog',
              '@radix-ui/react-dropdown-menu',
              '@radix-ui/react-hover-card',
              '@radix-ui/react-label',
              '@radix-ui/react-menubar',
              '@radix-ui/react-navigation-menu',
              '@radix-ui/react-popover',
              '@radix-ui/react-progress',
              '@radix-ui/react-radio-group',
              '@radix-ui/react-scroll-area',
              '@radix-ui/react-select',
              '@radix-ui/react-separator',
              '@radix-ui/react-slider',
              '@radix-ui/react-slot',
              '@radix-ui/react-switch',
              '@radix-ui/react-tabs',
              '@radix-ui/react-toggle',
              '@radix-ui/react-toggle-group',
              '@radix-ui/react-tooltip',
            ],
            // Heavy optional libraries - separate chunks for better caching
            'framer-motion': ['framer-motion'],
            'charts': ['recharts'],
            'forms': ['react-hook-form', '@hookform/resolvers', 'zod'],
          },
          // Optimize chunk size
          chunkFileNames: 'assets/[name]-[hash].js',
          entryFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
        },
      },
      // Increase chunk size warning limit for better chunking
      chunkSizeWarningLimit: 1000,
      // Target modern browsers for better optimization
      target: 'esnext',
      // Minify options - using esbuild for speed
      minify: 'esbuild',
    },
    optimizeDeps: {
      // Only scan the app entry HTML; avoids crawling unrelated *.html files
      entries: ['index.html'],
      include: [
        'react',
        'react/jsx-runtime',
        'react-dom',
        'react-dom/client',
        'react-router',
        '@convex-dev/auth/react',
        'framer-motion',
      ],
    },
    server: {
      // Bind to all interfaces so the browser runtime's server-ready event fires.
      host: true,
      port: 5173,
    },
  };
});
