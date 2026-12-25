/**
 * Central authorization module (SEC-10). Every route, server action, media token and
 * whiteboard token must ask this module before acting. Pure functions only: callers load the
 * facts (roles, settings) from the database and pass them in, which keeps rules testable.
 */
export * from "./types";
export * from "./account";
export * from "./meeting";
export * from "./classroom";
export * from "./whiteboard";
export * from "./staff";
export * from "./replay";
