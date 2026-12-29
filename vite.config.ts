import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import fs from "fs";
import { createHash } from "crypto";
import { componentTagger } from "lovable-tagger";

// Gera o sw.js com a lista exata dos arquivos desta versão, para o app abrir
// sem internet.
function offline(): Plugin {
  const fixed = ["favicon.ico", "favicon.png", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "manifest.webmanifest"];
  return {
    name: "vdj-offline",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      // A foto da página de vendas fica de fora: não é usada na narração.
      const built = Object.keys(bundle).filter(f => !f.endsWith(".jpg") && !f.endsWith(".map"));
      const files = [...new Set(["index.html", ...built, ...fixed])].map(f => `/${f}`);
      const template = fs.readFileSync(path.resolve(__dirname, "pwa/sw.js"), "utf8");
      const html = bundle["index.html"];
      const version = createHash("sha256")
        .update(JSON.stringify(files))
        .update(html && html.type === "asset" ? String(html.source) : "")
        .update(template)
        .digest("hex").slice(0, 10);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: template.replace("__VERSION__", version).replace("__FILES__", JSON.stringify(files)),
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), mode === "development" && componentTagger(), offline()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
