import { loadServerEnv } from "./lib/env.js";
import { createNodeServer } from "./node-server.js";

const env = loadServerEnv(process.env);
const server = createNodeServer();

server.listen(env.port);

export default server;
