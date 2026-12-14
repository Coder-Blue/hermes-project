import { upgradeWebSocket } from "@hono/node-server";
import type { WSMessageReceive } from "hono/ws";
import * as v from "valibot";
import {
  type AppMiddleware,
  type AppRouter,
  appFactory,
  getAuth,
  setAuth,
} from "../context/app-context.js";
import type { TokenVerifier } from "../domain/auth.js";
import { appError } from "../lib/app-error.js";
import { logger } from "../lib/logger.js";
import { type TurnConfig, createIceServers } from "../lib/turn.js";
import { parseQuery } from "../middleware/validate.js";
import { REALTIME_PROTOCOL_VERSION, WsHandshakeQuerySchema } from "../schemas/realtime.schema.js";
import type { RealtimeHub } from "../types/realtime.js";
import type { Clock } from "../types/runtime.js";

export type RealtimeRouteDependencies = {
  hub: RealtimeHub;
  tokenVerifier: TokenVerifier | null;
  authMiddleware: AppMiddleware;
  turnConfig: TurnConfig;
  clock: Clock;
};

function extractBearerToken(headerValue: string | undefined): string | null {
  if (headerValue === undefined) {
    return null;
  }

  const [scheme, token] = headerValue.trim().split(/\s+/, 2);

  if (scheme?.toLowerCase() !== "bearer" || token === undefined || token.length === 0) {
    return null;
  }

  return token;
}

const StringPayloadSchema = v.string();

async function decodeMessageData(data: WSMessageReceive): Promise<string> {
  if (v.is(StringPayloadSchema, data)) {
    return data;
  }

  if (data instanceof Blob) {
    return await data.text();
  }

  return Buffer.from(data).toString("utf8");
}

export function createRealtimeRoutes(deps: RealtimeRouteDependencies): AppRouter {
  const router = appFactory.createApp();

  router.use("/ice", deps.authMiddleware);
  router.get("/ice", async (c) => {
    const principal = getAuth(c);

    return c.json(await createIceServers(deps.turnConfig, principal.uid, deps.clock()));
  });

  router.use("/ws", async (c, next) => {
    if (deps.tokenVerifier === null) {
      throw appError(503, "AUTH_NOT_CONFIGURED", "Dịch vụ xác thực chưa được cấu hình.");
    }

    const headerToken = extractBearerToken(c.req.header("Authorization"));
    const query = parseQuery(c, WsHandshakeQuerySchema);
    const token = headerToken ?? query.token ?? null;

    if (token === null) {
      throw appError(401, "UNAUTHORIZED", "Thiếu mã xác thực. Vui lòng đăng nhập lại.");
    }

    const principal = await deps.tokenVerifier.verifyIdToken(token);

    if (principal === null || principal.uid.trim().length === 0) {
      throw appError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    setAuth(c, principal);
    await next();
  });

  router.get(
    "/ws",
    upgradeWebSocket((c) => {
      const principal = getAuth(c);
      const requestId = c.get("requestId");
      let connectionId: string | null = null;
      const registration = Promise.withResolvers<void>();

      return {
        async onOpen(_event, ws) {
          try {
            const result = await deps.hub.register({
              userId: principal.uid,
              transport: {
                send(payload) {
                  ws.send(payload);
                },
                close(code, reason) {
                  ws.close(code, reason);
                },
              },
            });

            if (result.ok) {
              connectionId = result.connectionId;
            }
          } catch (error) {
            logger.error("ws.register.failed", {
              requestId,
              userId: principal.uid,
              code: "WS_REGISTER_FAILED",
              error,
            });

            try {
              ws.close(1008, "REGISTRATION_FAILED");
            } catch {
              // Socket already closed.
            }
          } finally {
            registration.resolve();
          }
        },

        async onMessage(event, ws) {
          // The adapter replays frames received during onOpen, so wait for the
          // registration result instead of dropping the first signal.
          await registration.promise;

          if (connectionId === null) {
            return;
          }

          try {
            const rawText = await decodeMessageData(event.data);
            await deps.hub.handleInboundMessage(connectionId, rawText);
          } catch (error) {
            logger.error("ws.message.failed", {
              requestId,
              userId: principal.uid,
              connectionId,
              code: "WS_MESSAGE_FAILED",
              error,
            });

            try {
              ws.send(
                JSON.stringify({
                  v: REALTIME_PROTOCOL_VERSION,
                  type: "error",
                  code: "INTERNAL_ERROR",
                  message: "Không thể xử lý tín hiệu thời gian thực.",
                }),
              );
            } catch {
              // Socket already closed.
            }
          }
        },

        async onClose() {
          await registration.promise;

          if (connectionId === null) {
            return;
          }

          const closingId = connectionId;
          connectionId = null;

          try {
            await deps.hub.unregister(closingId);
          } catch (error) {
            logger.error("ws.unregister.failed", {
              requestId,
              userId: principal.uid,
              connectionId: closingId,
              code: "WS_UNREGISTER_FAILED",
              error,
            });
          }
        },

        async onError(error) {
          logger.error("ws.socket.error", {
            requestId,
            userId: principal.uid,
            connectionId: connectionId ?? undefined,
            code: "WS_SOCKET_ERROR",
            error,
          });

          await registration.promise;

          if (connectionId === null) {
            return;
          }

          const closingId = connectionId;
          connectionId = null;

          try {
            await deps.hub.unregister(closingId);
          } catch (unregisterError) {
            logger.error("ws.unregister.failed", {
              requestId,
              userId: principal.uid,
              connectionId: closingId,
              code: "WS_UNREGISTER_FAILED",
              error: unregisterError,
            });
          }
        },
      };
    }),
  );

  return router;
}
