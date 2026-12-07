import { createServer } from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { initSocket } from "./realtime/socket.js";

const app = createApp();
const server = createServer(app);
const io = initSocket(server);

// 0.0.0.0 so phones on the same Wi-Fi (and hosting providers) can reach the API.
server.listen(env.PORT, "0.0.0.0", () => {
  console.log(`S@H API listening on port ${env.PORT} (${env.NODE_ENV})`);
});

// Hosts like Render send SIGTERM when redeploying: stop cleanly.
async function shutdown(signal: string) {
  console.log(`${signal} received – shutting down`);
  io.close();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
