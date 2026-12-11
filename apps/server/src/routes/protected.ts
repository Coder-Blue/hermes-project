import { type AppMiddleware, type AppRouter, appFactory } from "../context/app-context.js";

export function createProtectedRouter(authMiddleware: AppMiddleware): AppRouter {
  const router = appFactory.createApp();

  router.use("*", authMiddleware);

  return router;
}
