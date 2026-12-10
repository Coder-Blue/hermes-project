import { createServerBundle } from "./app.js";

const bundle = createServerBundle();

export const injectWebSocket = bundle.injectWebSocket;
export const realtimeHub = bundle.hub;

export default bundle.app;
