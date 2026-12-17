import path from "node:path"
import { brotliDecompressSync } from "node:zlib"
import { AppArchive } from "../../packages/cli/src/app-archive"

const [executable, output] = Bun.argv.slice(2)
if (!executable || !output)
  throw new Error("Usage: extract-release-web.ts <verified release executable> <output directory>")

// The release embeds a JSON asset index immediately after its four-byte length.
const bytes = Buffer.from(await Bun.file(executable).arrayBuffer())
const wasmEntry = bytes.indexOf('"app_bg.wasm":[')
const index = wasmEntry < 0 ? -1 : bytes.lastIndexOf('{"', wasmEntry)
if (index < 4) throw new Error("Embedded Web UI archive not found in the release executable")

const assets = AppArchive.decode(bytes.subarray(index - 4))
for (const name of ["index.html", "boot.js", "app.js", "app_bg.wasm"]) {
  if (!assets[name]?.length) throw new Error(`Missing embedded Web UI asset: ${name}`)
}

for (const [name, compressed] of Object.entries(assets)) {
  if (name.includes("\\") || name.split("/").some((part) => part === "" || part === "." || part === "..")) {
    throw new Error(`Invalid embedded Web UI asset path: ${name}`)
  }
  await Bun.write(path.join(output, name), brotliDecompressSync(compressed))
}
console.log(`Extracted ${Object.keys(assets).length} Web UI assets from the release executable`)
