const messages = {
  FIREBASE_CONFIG_INVALID: "Cấu hình Firebase không hợp lệ.",
  FIREBASE_UNAVAILABLE: "Hiện không thể kết nối dữ liệu. Vui lòng thử lại sau.",
  PROFILE_INPUT_INVALID: "Thông tin hồ sơ không hợp lệ.",
  PROFILE_DATA_INVALID: "Hiện không thể đọc hồ sơ. Vui lòng thử lại sau.",
  INPUT_INVALID: "Dữ liệu không hợp lệ.",
  DATA_INVALID: "Dữ liệu hiện không thể sử dụng.",
  NOT_FOUND: "Không tìm thấy dữ liệu.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  IDENTITY_UNVERIFIED: "Bạn cần xác minh email hoặc số điện thoại.",
  AGE_GATE_REQUIRED: "Bạn cần hoàn tất xác nhận đủ 18 tuổi.",
  AGE_RESTRICTED: "Hermes chỉ dành cho người từ 18 tuổi.",
  ACCOUNT_RESTRICTED: "Tài khoản hiện không thể sử dụng tính năng này.",
  SESSION_REVOKED: "Phiên đăng nhập đã hết hạn hoặc bị thu hồi.",
  AUTH_INVALID: "Thông tin đăng nhập không hợp lệ hoặc đã hết hạn.",
  REAUTH_REQUIRED: "Bạn cần đăng nhập lại để tiếp tục.",
  APP_CHECK_INVALID: "Không thể xác minh ứng dụng.",
  IDEMPOTENCY_CONFLICT: "Mã yêu cầu đã được dùng cho thao tác khác.",
  BLOCKED: "Hiện không thể kết nối với người dùng này.",
  USER_BUSY: "Người dùng đang trong cuộc trò chuyện khác.",
  PAIR_REPEATED: "Vui lòng gặp một người khác trước khi kết nối lại.",
  COOLDOWN: "Vui lòng chờ trước khi tiếp tục tìm người.",
  INVALID_STATE: "Trạng thái hiện tại không cho phép thao tác này.",
  DECISION_EXPIRED: "Thời gian lựa chọn kết nối đã kết thúc.",
  ROOM_FULL: "Phòng đã đủ năm người.",
  STORAGE_NOT_CONFIGURED: "Chưa cấu hình nơi lưu ảnh đại diện.",
  UPLOAD_INVALID: "Ảnh đại diện không hợp lệ hoặc vượt quá dung lượng cho phép.",
} as const;

export class FirebaseRepositoryError extends Error {
  constructor(readonly code: keyof typeof messages) {
    super(messages[code]);
    this.name = "FirebaseRepositoryError";
  }
}
