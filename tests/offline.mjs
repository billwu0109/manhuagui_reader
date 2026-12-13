// Loaded before application imports, including in every node:test worker.
// Fail even when the application catches a connection error and falls back.
import { Socket } from "node:net";
import { Socket as DatagramSocket } from "node:dgram";

function offline() {
  process.exitCode = 1;
  throw new Error(
    "Network disabled in unit tests. Use a local fixture or mock.",
  );
}

globalThis.fetch = offline;
Socket.prototype.connect = offline;
DatagramSocket.prototype.connect = offline;
DatagramSocket.prototype.send = offline;
