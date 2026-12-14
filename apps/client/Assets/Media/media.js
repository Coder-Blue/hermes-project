const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");
const remoteTile = document.getElementById("remoteTile");
const remoteLabel = document.getElementById("remoteLabel");
const participants = document.getElementById("participants");
const statusLabel = document.getElementById("status");
const qualityLabel = document.getElementById("quality");
const micButton = document.getElementById("micButton");
const cameraButton = document.getElementById("cameraButton");
const blockButton = document.getElementById("blockButton");
const reportButton = document.getElementById("reportButton");
const friendButton = document.getElementById("friendButton");
const leaveButton = document.getElementById("leaveButton");
const callTitle = document.getElementById("callTitle");
const callSubtitle = document.getElementById("callSubtitle");
const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");

let mode = null;
let peerOptions = null;
let peer = null;
let localStream = null;
let pendingCandidates = [];
let pendingRemoteSdp = null;
let liveKitRoom = null;
let offerRetryTimer = null;
let offerRetryCount = 0;
let sentOfferSdp = null;
let seenOfferSdp = null;
let seenAnswerSdp = null;
let localAnswerSdp = null;
let micEnabled = true;
let cameraEnabled = true;
let cameraAutoDisabled = false;
let qualityTimer = null;
let lastQualityTotals = null;
let ended = false;
const tiles = new Map();

function post(message) {
  window.chrome.webview.postMessage({ v: 1, ...message });
}

function setStatus(text) {
  statusLabel.textContent = text;
}

function formatChatTime(value) {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

function ensureChatEmptyState() {
  if (chatMessages.children.length === 0) {
    const empty = document.createElement("p");
    empty.className = "chat-empty";
    empty.textContent = "Chưa có tin nhắn. Nhắn vài dòng để bắt đầu câu chuyện.";
    chatMessages.appendChild(empty);
  }
}

function appendChatMessage({ fromUserId, body, sentAt, outgoing }) {
  const empty = chatMessages.querySelector(".chat-empty");
  if (empty !== null) {
    empty.remove();
  }

  const item = document.createElement("article");
  item.className = `chat-message${outgoing ? " outgoing" : ""}`;
  const meta = document.createElement("div");
  meta.className = "chat-meta";
  const sender = document.createElement("span");
  sender.textContent = outgoing ? "Bạn" : "Người tham gia";
  sender.title = outgoing ? "Bạn" : fromUserId || "";
  const time = document.createElement("span");
  time.textContent = formatChatTime(sentAt);
  const text = document.createElement("p");
  text.className = "chat-body";
  text.textContent = body;
  meta.append(sender, time);
  item.append(meta, text);
  chatMessages.appendChild(item);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

ensureChatEmptyState();

function setQuality(level) {
  const labels = {
    good: "Kết nối tốt",
    fair: "Kết nối ổn định",
    poor: "Kết nối yếu",
    unknown: "Đang kiểm tra kết nối",
  };
  const safeLevel = level in labels ? level : "unknown";
  qualityLabel.textContent = labels[safeLevel];
  qualityLabel.className = `quality ${safeLevel}`;
}

async function applyQuality(message) {
  setQuality(message.level);

  if (message.downgrade) {
    setStatus("Kết nối yếu. Đã tắt camera để giữ âm thanh.");

    if (cameraEnabled) {
      cameraAutoDisabled = true;
      await setCameraEnabled(false);
    }

    return;
  }

  if (cameraAutoDisabled && (message.level === "good" || message.level === "fair")) {
    setStatus("Kết nối đã ổn định. Bạn có thể bật lại camera.");
  }
}

function startPeerQualityMonitor() {
  stopPeerQualityMonitor();
  lastQualityTotals = null;
  qualityTimer = setInterval(() => {
    void samplePeerQuality();
  }, 3_000);
}

function stopPeerQualityMonitor() {
  if (qualityTimer !== null) {
    clearInterval(qualityTimer);
    qualityTimer = null;
  }

  lastQualityTotals = null;
}

async function samplePeerQuality() {
  if (ended || peer === null || peer.connectionState !== "connected") {
    return;
  }

  let packetsReceived = 0;
  let packetsLost = 0;
  let jitterMs = 0;
  let rttMs = 0;

  try {
    const stats = await peer.getStats();

    stats.forEach((report) => {
      const kind = report.kind || report.mediaType;

      if (report.type === "inbound-rtp" && (kind === "audio" || kind === "video")) {
        packetsReceived += report.packetsReceived || 0;
        packetsLost += report.packetsLost || 0;
        jitterMs = Math.max(jitterMs, (report.jitter || 0) * 1_000);
      }

      if (report.type === "candidate-pair" && report.state === "succeeded") {
        rttMs = Math.max(rttMs, (report.currentRoundTripTime || 0) * 1_000);
      }
    });
  } catch (error) {
    return;
  }

  let lossRatio = 0;

  if (lastQualityTotals !== null) {
    const received = Math.max(0, packetsReceived - lastQualityTotals.received);
    const lost = Math.max(0, packetsLost - lastQualityTotals.lost);
    const total = received + lost;
    lossRatio = total > 0 ? lost / total : 0;
  }

  lastQualityTotals = { received: packetsReceived, lost: packetsLost };
  post({ type: "quality-metrics", lossRatio, rttMs, jitterMs });
}

function fail(message) {
  setStatus(message);
  post({ type: "error", message });
}

function attachLocal(stream) {
  localStream = stream;
  localVideo.srcObject = stream;
}

async function getLocalMedia() {
  if (localStream !== null) {
    return localStream;
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
  attachLocal(stream);
  return stream;
}

function createPeer(options) {
  if (peer !== null) {
    return peer;
  }

  const configuration = { iceServers: options.iceServers || [] };
  peer = new RTCPeerConnection(configuration);

  peer.onicecandidate = (event) => {
    if (event.candidate !== null) {
      post({
        type: "ice",
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
      });
    }
  };

  peer.ontrack = (event) => {
    remoteTile.hidden = false;
    remoteVideo.srcObject = event.streams[0];
    setStatus("Đã kết nối âm thanh và video.");
  };

  peer.onconnectionstatechange = () => {
    if (peer === null) {
      return;
    }

    if (peer.connectionState === "connected") {
      stopOfferRetry();
      startPeerQualityMonitor();
      setStatus("Đã kết nối âm thanh và video.");
    } else if (peer.connectionState === "failed") {
      stopPeerQualityMonitor();
      fail("Không thể kết nối trực tiếp. Hãy thử lại hoặc dùng TURN.");
    } else if (peer.connectionState === "disconnected") {
      stopPeerQualityMonitor();
      setStatus("Kết nối đang gián đoạn...");
    }
  };

  return peer;
}

async function startPeer(options) {
  mode = "peer";
  peerOptions = options;
  const isSpark = options.targetType === "spark";
  const canModerate = isSpark || options.targetType === "call";
  callTitle.textContent = isSpark ? "Spark Hermes" : "Cuộc gọi Hermes";
  callSubtitle.textContent = isSpark
    ? "Cuộc gọi video ngẫu nhiên"
    : "Kết nối video riêng tư";
  friendButton.hidden = !isSpark;
  blockButton.hidden = !canModerate;
  reportButton.hidden = !canModerate;
  setStatus("Đang bật camera và micro...");

  try {
    const stream = await getLocalMedia();
    const connection = createPeer(options);

    for (const track of stream.getTracks()) {
      connection.addTrack(track, stream);
    }

    if (options.role === "offerer") {
      const offer = await connection.createOffer();
      await connection.setLocalDescription(offer);
      startOfferRetry(offer.sdp);
      setStatus("Đang chờ người kia kết nối...");
    } else {
      setStatus("Đang chờ tín hiệu từ người kia...");
    }

    if (pendingRemoteSdp !== null) {
      const buffered = pendingRemoteSdp;
      pendingRemoteSdp = null;
      await applyRemoteSdp(buffered);
    }
  } catch (error) {
    fail("Không thể truy cập camera hoặc micro. Hãy kiểm tra quyền Windows.");
  }
}

function startOfferRetry(sdp) {
  stopOfferRetry();
  sentOfferSdp = sdp;
  offerRetryCount = 0;
  post({ type: "sdp", sdpType: "offer", sdp });

  offerRetryTimer = setInterval(() => {
    if (sentOfferSdp === null || offerRetryCount >= 10) {
      stopOfferRetry();
      return;
    }

    offerRetryCount += 1;
    post({ type: "sdp", sdpType: "offer", sdp: sentOfferSdp });
  }, 2_000);
}

function stopOfferRetry() {
  if (offerRetryTimer !== null) {
    clearInterval(offerRetryTimer);
    offerRetryTimer = null;
  }

  sentOfferSdp = null;
}

async function applyRemoteSdp(message) {
  if (peerOptions === null) {
    pendingRemoteSdp = message;
    return;
  }

  if (message.sdpType === "offer") {
    if (seenOfferSdp === message.sdp) {
      if (localAnswerSdp !== null) {
        post({ type: "sdp", sdpType: "answer", sdp: localAnswerSdp });
      }

      return;
    }

    seenOfferSdp = message.sdp;
  } else {
    if (seenAnswerSdp === message.sdp) {
      return;
    }

    seenAnswerSdp = message.sdp;
    stopOfferRetry();
  }

  try {
    await getLocalMedia();
    const connection = createPeer(peerOptions);

    if (peer === connection && connection.getSenders().length === 0 && localStream !== null) {
      for (const track of localStream.getTracks()) {
        connection.addTrack(track, localStream);
      }
    }

    await connection.setRemoteDescription({ type: message.sdpType, sdp: message.sdp });

    for (const candidate of pendingCandidates) {
      await connection.addIceCandidate(candidate);
    }

    pendingCandidates = [];

    if (message.sdpType === "offer") {
      const answer = await connection.createAnswer();
      await connection.setLocalDescription(answer);
      localAnswerSdp = answer.sdp;
      post({ type: "sdp", sdpType: "answer", sdp: answer.sdp });
    }

    setStatus("Đã kết nối âm thanh và video.");
  } catch (error) {
    fail("Không thể xử lý tín hiệu kết nối video.");
  }
}

async function applyRemoteIce(message) {
  const candidate = {
    candidate: message.candidate,
    sdpMid: message.sdpMid ?? null,
    sdpMLineIndex: message.sdpMLineIndex ?? null,
  };

  if (peer === null || peer.remoteDescription === null) {
    pendingCandidates.push(candidate);
    return;
  }

  try {
    await peer.addIceCandidate(candidate);
  } catch (error) {
    // A late candidate after a closed connection is harmless.
  }
}

function createTile(identity, isLocal = false) {
  const existing = tiles.get(identity);

  if (existing !== undefined) {
    return existing;
  }

  const tile = document.createElement("section");
  tile.className = "tile";
  const video = document.createElement("video");
  video.autoplay = true;
  video.playsInline = true;
  if (isLocal) {
    video.muted = true;
    tile.classList.add("local");
  }
  const label = document.createElement("span");
  label.className = "label";
  label.textContent = isLocal ? "Bạn" : "Người tham gia";
  tile.appendChild(video);
  tile.appendChild(label);
  participants.appendChild(tile);
  const entry = { tile, video };
  tiles.set(identity, entry);

  return entry;
}

function removeTile(identity) {
  const entry = tiles.get(identity);

  if (entry === undefined) {
    return;
  }

  entry.tile.remove();
  tiles.delete(identity);
}

function attachPublishedTrack(track, publication, participant) {
  const identity = participant.identity;

  if (track.kind === "video") {
    const tile = createTile(identity);
    track.attach(tile.video);
    return;
  }

  if (track.kind === "audio") {
    const audio = track.attach();
    audio.autoplay = true;
    audio.style.display = "none";
    participants.appendChild(audio);
  }
}

function detachPublishedTrack(track) {
  for (const element of track.detach()) {
    element.remove();
  }
}

async function startLiveKit(message) {
  mode = "livekit";
  callTitle.textContent = "Phòng Hermes";
  callSubtitle.textContent = "Trò chuyện nhóm";
  friendButton.hidden = true;
  setStatus("Đang kết nối phòng gọi...");

  if (!window.LivekitClient) {
    fail("Không thể tải bộ điều khiển phòng gọi.");
    return;
  }

  try {
    const { Room, RoomEvent, Track } = window.LivekitClient;
    liveKitRoom = new Room({ adaptiveStream: true, dynacast: true });

    liveKitRoom.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
      attachPublishedTrack(track, publication, participant);
    });
    liveKitRoom.on(RoomEvent.TrackUnsubscribed, (track) => {
      detachPublishedTrack(track);
    });
    liveKitRoom.on(RoomEvent.ParticipantDisconnected, (participant) => {
      removeTile(participant.identity);
    });
    liveKitRoom.on(RoomEvent.Disconnected, () => {
      if (!ended) {
        post({ type: "ended" });
      }
      setStatus("Đã rời phòng gọi.");
    });
    liveKitRoom.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
      if (participant.identity === liveKitRoom.localParticipant.identity) {
        post({ type: "quality-level", level: quality });
      }
    });

    await liveKitRoom.connect(message.url, message.token);

    try {
      await liveKitRoom.startAudio();
    } catch (error) {
      // The WebView2 autoplay policy normally covers this; the quality label still works.
    }

    await liveKitRoom.localParticipant.setCameraEnabled(true);
    await liveKitRoom.localParticipant.setMicrophoneEnabled(true);

    const cameraPublication = liveKitRoom.localParticipant.getTrackPublication(
      Track.Source.Camera,
    );

    if (cameraPublication !== undefined && cameraPublication.track !== undefined) {
      cameraPublication.track.attach(localVideo);
    }

    for (const participant of liveKitRoom.remoteParticipants.values()) {
      for (const publication of participant.trackPublications.values()) {
        if (publication.track !== undefined && publication.isSubscribed) {
          attachPublishedTrack(publication.track, publication, participant);
        }
      }
    }

    setStatus("Đã vào phòng gọi.");
  } catch (error) {
    fail("Không thể vào phòng gọi. Hãy kiểm tra LiveKit và quyền camera.");
  }
}

async function setMicrophoneEnabled(enabled) {
  micEnabled = enabled;
  micButton.textContent = micEnabled ? "Tắt micro" : "Bật micro";
  micButton.classList.toggle("off", !micEnabled);
  micButton.setAttribute("aria-pressed", String(!micEnabled));

  try {
    if (mode === "peer" && localStream !== null) {
      for (const track of localStream.getAudioTracks()) {
        track.enabled = micEnabled;
      }
    } else if (mode === "livekit" && liveKitRoom !== null) {
      await liveKitRoom.localParticipant.setMicrophoneEnabled(micEnabled);
    }
  } catch (error) {
    fail("Không thể thay đổi trạng thái micro.");
    return;
  }

  post({ type: "state", micEnabled, cameraEnabled });
}

async function setCameraEnabled(enabled) {
  cameraEnabled = enabled;

  if (enabled) {
    cameraAutoDisabled = false;
  }

  cameraButton.textContent = cameraEnabled ? "Tắt camera" : "Bật camera";
  cameraButton.classList.toggle("off", !cameraEnabled);
  cameraButton.setAttribute("aria-pressed", String(!cameraEnabled));

  try {
    if (mode === "peer" && localStream !== null) {
      for (const track of localStream.getVideoTracks()) {
        track.enabled = cameraEnabled;
      }
    } else if (mode === "livekit" && liveKitRoom !== null) {
      await liveKitRoom.localParticipant.setCameraEnabled(cameraEnabled);
    }
  } catch (error) {
    fail("Không thể thay đổi trạng thái camera.");
    return;
  }

  post({ type: "state", micEnabled, cameraEnabled });
}

async function toggleMicrophone() {
  await setMicrophoneEnabled(!micEnabled);
}

async function toggleCamera() {
  await setCameraEnabled(!cameraEnabled);
}

function stopAll() {
  if (ended) {
    return;
  }

  ended = true;

  if (localStream !== null) {
    for (const track of localStream.getTracks()) {
      track.stop();
    }
    localStream = null;
  }

  if (peer !== null) {
    peer.close();
    peer = null;
  }

  if (liveKitRoom !== null) {
    liveKitRoom.disconnect();
    liveKitRoom = null;
  }

  pendingCandidates = [];
  pendingRemoteSdp = null;
  seenOfferSdp = null;
  seenAnswerSdp = null;
  localAnswerSdp = null;
  cameraAutoDisabled = false;
  stopPeerQualityMonitor();
  stopOfferRetry();
  localVideo.srcObject = null;
  remoteVideo.srcObject = null;
  remoteTile.hidden = true;
  setStatus("Cuộc gọi đã kết thúc.");
  post({ type: "ended" });
}

async function handleHostMessage(message) {
  if (message === null || message.v !== 1) {
    return;
  }

  switch (message.type) {
    case "start-peer":
      startPeer({
        iceServers: message.iceServers || [],
        role: message.role,
        targetType: message.targetType,
        targetId: message.targetId,
        toUserId: message.toUserId,
      });
      break;
    case "start-livekit":
      startLiveKit(message);
      break;
    case "chat-message":
      if (typeof message.body === "string" && message.body.trim().length > 0) {
        appendChatMessage({
          fromUserId: message.fromUserId || "",
          body: message.body.slice(0, 500),
          sentAt: message.sentAt,
          outgoing: false,
        });
      }
      break;
    case "remote-sdp":
      applyRemoteSdp(message);
      break;
    case "remote-ice":
      applyRemoteIce(message);
      break;
    case "set-muted":
      await setMicrophoneEnabled(!message.muted);
      break;
    case "set-camera":
      await setCameraEnabled(message.enabled);
      break;
    case "quality":
      await applyQuality(message);
      break;
    case "stop":
      stopAll();
      break;
    default:
      break;
  }
}

window.chrome.webview.addEventListener("message", (event) => {
  void handleHostMessage(event.data);
});

micButton.addEventListener("click", () => toggleMicrophone());
cameraButton.addEventListener("click", () => toggleCamera());
blockButton.addEventListener("click", () => post({ type: "block" }));
reportButton.addEventListener("click", () => post({ type: "report" }));
friendButton.addEventListener("click", () => post({ type: "friend" }));
leaveButton.addEventListener("click", () => stopAll());
chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const body = chatInput.value.trim();

  if (body.length === 0) {
    return;
  }

  const clipped = body.slice(0, 500);
  post({ type: "chat-send", body: clipped });
  appendChatMessage({
    fromUserId: "",
    body: clipped,
    sentAt: new Date().toISOString(),
    outgoing: true,
  });
  chatInput.value = "";
  chatInput.focus();
});

setStatus("Sẵn sàng. Nhấn tham gia để bật camera và micro.");
post({ type: "ready" });
