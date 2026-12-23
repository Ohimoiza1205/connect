// Runs before the web app starts on the server (D-060). A page that was open before an update still
// asks for scripts of the version it came from, for example when someone opens a whiteboard. This
// keeps the files of the last versions in a folder that outlives the container, and puts them next
// to the new ones. File names hold a hash of their content, so versions never overwrite each other.
//
//   node scripts/keep-static.mjs [app folder] [folder to keep them in]
//
// A failure here is reported and never stops the app from starting.
import { cp, mkdir, readdir, readFile, rename, rm, stat, utimes } from "node:fs/promises";
import path from "node:path";

const VERSIONS = 4;
const [app = ".", keep = "/app/kept-files"] = process.argv.slice(2);

try {
  const own = path.join(app, ".next", "static");
  const id = (await readFile(path.join(app, ".next", "BUILD_ID"), "utf8")).trim();
  const mine = path.join(keep, id);
  await mkdir(keep, { recursive: true });
  if (!(await stat(mine).catch(() => null))) {
    // Under another name until it is complete: a copy that was cut off is never used.
    const part = path.join(keep, ".part");
    await rm(part, { recursive: true, force: true });
    await cp(own, part, { recursive: true });
    await rename(part, mine);
  }
  const now = new Date();
  await utimes(mine, now, now);

  const versions = [];
  for (const name of await readdir(keep)) {
    if (!name.startsWith(".")) {
      versions.push({ name, at: (await stat(path.join(keep, name))).mtimeMs });
    }
  }
  versions.sort((a, b) => b.at - a.at);
  for (const [i, v] of versions.entries()) {
    const dir = path.join(keep, v.name);
    if (i >= VERSIONS) await rm(dir, { recursive: true, force: true });
    else if (v.name !== id) await cp(dir, own, { recursive: true, force: false });
  }
  console.log(`keep-static: ${Math.min(versions.length, VERSIONS)} version(s) can still be opened`);
} catch (e) {
  console.error("keep-static: old pages may need to be loaded again.", e);
}
