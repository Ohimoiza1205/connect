// Checks production settings before going live (Phase 19 prep).
//   npm run preflight -w @connect/web
// Exits with an error and a list of problems when something would be unsafe or broken.
import { productionProblems } from "../src/lib/preflight.mjs";

const problems = productionProblems(process.env);
if (problems.length > 0) {
  console.error("Not ready for production:");
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log("Production settings look complete.");
