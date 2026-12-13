import { bodyLimit } from "hono/body-limit";
import { type AppMiddleware, appFactory } from "../context/app-context.js";
import { appError } from "../lib/app-error.js";

const METHODS_WITH_OPTIONAL_JSON_BODY = new Set(["POST", "PATCH", "PUT"]);

export type BodyLimitPolicyOptions = {
  maxBodyBytes: number;
};

export function isJsonMediaType(headerValue: string | undefined): boolean {
  if (headerValue === undefined) {
    return false;
  }

  const mediaType = headerValue.split(";", 1)[0]?.trim().toLowerCase() ?? "";

  return mediaType === "application/json" || mediaType.endsWith("+json");
}

function hasIncomingPayload(
  contentLengthHeader: string | undefined,
  transferEncodingHeader: string | undefined,
  hasRawBody: boolean,
): boolean {
  if (transferEncodingHeader !== undefined && transferEncodingHeader.trim().length > 0) {
    return true;
  }

  if (contentLengthHeader !== undefined) {
    const parsedLength = Number(contentLengthHeader.trim());

    if (!Number.isFinite(parsedLength) || parsedLength > 0) {
      return true;
    }
  }

  return hasRawBody;
}

export function createBodyLimitMiddleware(options: BodyLimitPolicyOptions): AppMiddleware {
  return bodyLimit({
    maxSize: options.maxBodyBytes,
    onError() {
      throw appError(
        413,
        "PAYLOAD_TOO_LARGE",
        "Kích thước dữ liệu gửi lên vượt quá giới hạn cho phép.",
      );
    },
  });
}

export const jsonContentTypeMiddleware: AppMiddleware = appFactory.defineMiddleware(
  async (c, next) => {
    const method = c.req.method.toUpperCase();

    if (!METHODS_WITH_OPTIONAL_JSON_BODY.has(method)) {
      await next();

      return;
    }

    const contentType = c.req.header("Content-Type");

    if (contentType !== undefined) {
      if (!isJsonMediaType(contentType)) {
        throw appError(
          415,
          "UNSUPPORTED_MEDIA_TYPE",
          "Máy chủ chỉ chấp nhận định dạng dữ liệu application/json.",
        );
      }

      await next();

      return;
    }

    const hasPayload = hasIncomingPayload(
      c.req.header("Content-Length"),
      c.req.header("Transfer-Encoding"),
      c.req.raw.body !== null,
    );

    if (hasPayload) {
      throw appError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Yêu cầu có dữ liệu gửi kèm bắt buộc phải khai báo Content-Type: application/json.",
      );
    }

    await next();
  },
);
