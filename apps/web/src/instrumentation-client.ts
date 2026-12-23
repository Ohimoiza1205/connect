import { reportError } from "./lib/report-problem";

// Runs before the page comes to life, so an error while it does is noticed too (D-061).
window.addEventListener("error", (e) => reportError(e.error));
window.addEventListener("unhandledrejection", (e) => reportError(e.reason));
