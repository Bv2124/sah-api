import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { env } from "../config/env.js";

let io: Server | null = null;

/** Attaches Socket.io to the HTTP server. No events yet – chat, location and notifications arrive in later phases. */
export function initSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: { origin: env.CORS_ORIGINS, credentials: true },
  });
  return io;
}

/** The Socket.io server, or null before the server has started (e.g. in tests). */
export const getIo = (): Server | null => io;
