import { defineConfig, UserManifest } from 'wxt';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

const perBrowserManifest: Record<string, Record<number, UserManifest>> = {
  chrome: {
    3: {
      version: "1.4.0",
      permissions: [
        "storage",
        "contextMenus",
        "sidePanel",
        "scripting",
        "activeTab",
      ],
      commands: {
        "speak-selection": {
          suggested_key: {
            default: "Ctrl+Shift+S",
            mac: "Command+Shift+S"
          },
          description: "朗读选中的文本"
        }
      },
      minimum_chrome_version: "116",
    },
  },
  firefox: {
    2: {
      version: "1.4.0",
      permissions: [
        "storage",
        "contextMenus",
        "scripting",
        "activeTab",
      ],
      commands: {
        "speak-selection": {
          suggested_key: {
            // for firefox, Ctrl+Shift+S is already used for "screenshots"
            default: "Ctrl+Shift+F",
            mac: "Command+Shift+F"
          },
          description: "朗读选中的文本"
        }
      },
    },
  }
};

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [
      nodePolyfills() as any,
    ],
    optimizeDeps: {
      include: ['@mui/icons-material', '@emotion/styled', '@emotion/react', '@mui/material'],
    }
  }),
  manifest: ({ browser, manifestVersion }) => ({
    name: "MS Edge TTS（文本转语音）",
    description: "使用 Microsoft Edge 在线语音朗读选中的文本。",
    author: "https://github.com/yacine-bens",
    homepage_url: "https://github.com/yacine-bens/MsEdge-TTS-Extension.git",
    action: {
      "default_title": "MS Edge TTS（文本转语音）"
    },
    ...perBrowserManifest[browser][manifestVersion],
  })
});
