import fs from "node:fs"
import path from "node:path"

const root = path.join(process.cwd(), "app", "api")

function walk(dir) {
  const out = []
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name)
    if (name.isDirectory()) out.push(...walk(p))
    else if (name.name === "route.ts") out.push(p)
  }
  return out
}

const files = walk(root)
for (const f of files) {
  const c = fs.readFileSync(f, "utf8")
  if (!c.includes("request.json")) continue
  if (c.includes("parseJsonBody(")) continue
  if (c.includes(".safeParse(") && c.includes("request.json")) continue
  console.log(path.relative(process.cwd(), f))
}
