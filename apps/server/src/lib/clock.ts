import type { Clock } from "../types/runtime.js";

export type { Clock };

export const systemClock: Clock = () => new Date();
