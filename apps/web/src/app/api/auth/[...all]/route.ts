import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/server/auth";

const handler = (request: Request) =>
  toNextJsHandler(auth())[request.method === "GET" ? "GET" : "POST"](request);

export const GET = handler;
export const POST = handler;
