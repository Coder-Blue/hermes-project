using client.Application.Contracts;
using client.Application.Ports;
using client.Components.Dialogs;
using client.Components.Layouts;
using client.Core.Theme;
using client.Infrastructure.Http;
using Microsoft.Web.WebView2.Core;

namespace client.Main.Media;

internal enum MediaSessionMode
{
    Peer,
    LiveKit,
}

internal sealed record MediaSessionRequest(
    MediaSessionMode Mode,
    string TargetType,
    string TargetId,
    string PeerUserId,
    string Role,
    string? LiveKitUrl,
    string? LiveKitToken,
    string? CallId);

internal sealed class MediaForm : HermesForm
{
    private readonly IHermesApi api;
    private readonly IRealtimeClient realtime;
    private readonly MediaSessionRequest request;
    private readonly MediaSurface surface;
    private readonly ConnectionQualityMonitor qualityMonitor;
    private readonly TaskCompletionSource<bool> ready = new(
        TaskCreationOptions.RunContinuationsAsynchronously);

    private bool initialized;

    internal string TargetType => request.TargetType;

    public MediaForm(
        IHermesApi api,
        IRealtimeClient realtime,
        MediaSessionRequest request)
    {
        this.api = api;
        this.realtime = realtime;
        this.request = request;

        Text = request.TargetType == "room" ? "Phòng gọi Hermes" : "Cuộc gọi Hermes";
        StartPosition = FormStartPosition.CenterParent;
        MinimumSize = new Size(760, 560);
        ClientSize = new Size(1000, 720);
        BackColor = AppPalette.CameraSurface;
        ApplyMaterialTheme(isDateMode: false);
        qualityMonitor = new ConnectionQualityMonitor(
            request.Mode == MediaSessionMode.LiveKit ? 1 : 3);

        surface = new MediaSurface();
        Controls.Add(surface);
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);

        if (initialized)
        {
            return;
        }

        initialized = true;
        surface.Ready += SurfaceReady;
        surface.SdpGenerated += SurfaceSdpGenerated;
        surface.IceCandidateGenerated += SurfaceIceCandidateGenerated;
        surface.QualityMeasured += SurfaceQualityMeasured;
        surface.QualityLevelReported += SurfaceQualityLevelReported;
        surface.Ended += SurfaceEnded;
        surface.Failed += SurfaceFailed;
        realtime.SignalReceived += RealtimeSignalReceived;

        try
        {
            await surface.InitializeAsync();

            if (IsDisposed)
            {
                return;
            }

            Task completed = await Task.WhenAny(ready.Task, Task.Delay(TimeSpan.FromSeconds(15)));

            if (IsDisposed)
            {
                return;
            }

            if (completed != ready.Task)
            {
                AppDialog.ShowInfo(
                    this,
                    "Không thể mở camera",
                    "Bề mặt gọi video chưa sẵn sàng. Vui lòng kiểm tra WebView2 Runtime.");
                Close();
                return;
            }

            if (request.Mode == MediaSessionMode.LiveKit)
            {
                if (request.LiveKitUrl is null || request.LiveKitToken is null)
                {
                    throw new InvalidOperationException("LiveKit grant is missing.");
                }

                await surface.StartLiveKitAsync(request.LiveKitUrl, request.LiveKitToken);
                return;
            }

            IceServersResponse ice = await api.GetIceServersAsync(CancellationToken.None);
            await surface.StartPeerAsync(
                ice.IceServers,
                request.Role,
                request.TargetType,
                request.TargetId,
                request.PeerUserId);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            AppDialog.ShowInfo(
                this,
                "Thiếu WebView2 Runtime",
                "Hãy cài Microsoft Edge WebView2 Runtime để dùng camera và micro.");
            Close();
        }
        catch (HermesApiException error)
        {
            AppDialog.ShowInfo(this, "Không thể kết nối cuộc gọi", error.Message);
            Close();
        }
        catch (HttpRequestException)
        {
            AppDialog.ShowInfo(
                this,
                "Không thể kết nối cuộc gọi",
                "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
            Close();
        }
        catch (InvalidOperationException)
        {
            AppDialog.ShowInfo(this, "Không thể kết nối cuộc gọi", "Thiếu thông tin cuộc gọi.");
            Close();
        }
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        surface.Ready -= SurfaceReady;
        surface.SdpGenerated -= SurfaceSdpGenerated;
        surface.IceCandidateGenerated -= SurfaceIceCandidateGenerated;
        surface.QualityMeasured -= SurfaceQualityMeasured;
        surface.QualityLevelReported -= SurfaceQualityLevelReported;
        surface.Ended -= SurfaceEnded;
        surface.Failed -= SurfaceFailed;
        realtime.SignalReceived -= RealtimeSignalReceived;
        _ = surface.StopAsync();
        _ = TeardownAsync();
        base.OnFormClosed(e);
    }

    private void SurfaceReady(object? sender, EventArgs e) => ready.TrySetResult(true);

    private void SurfaceQualityMeasured(object? sender, MediaQualitySample sample) =>
        ApplyQuality(ConnectionQualityEvaluator.Evaluate(sample));

    private void SurfaceQualityLevelReported(object? sender, MediaQualityLevel level) =>
        ApplyQuality(level);

    private void ApplyQuality(MediaQualityLevel level)
    {
        if (IsDisposed || !qualityMonitor.Observe(level, out bool shouldDowngrade))
        {
            return;
        }

        _ = surface.SendQualityAsync(level, shouldDowngrade);
    }

    private async Task TeardownAsync()
    {
        try
        {
            if (request.CallId is not null && request.CallId.Length > 0)
            {
                await api.EndCallAsync(request.CallId, CancellationToken.None);
            }
            else if (request.TargetType == "room")
            {
                await api.LeaveRoomAsync(request.TargetId, CancellationToken.None);
            }
        }
        catch (HermesApiException)
        {
            // The call or room may already have ended on the other side.
        }
        catch (HttpRequestException)
        {
            // The call already ended locally; the server sweep finalizes the record.
        }
    }

    private async void SurfaceSdpGenerated(object? sender, MediaSdpEventArgs e)
    {
        try
        {
            if (e.SdpType == "offer")
            {
                await realtime.SendOfferAsync(
                    request.TargetType,
                    request.TargetId,
                    request.PeerUserId,
                    e.Sdp,
                    CancellationToken.None);
            }
            else
            {
                await realtime.SendAnswerAsync(
                    request.TargetType,
                    request.TargetId,
                    request.PeerUserId,
                    e.Sdp,
                    CancellationToken.None);
            }
        }
        catch (HermesApiException error)
        {
            AppDialog.ShowInfo(this, "Không thể gửi tín hiệu", error.Message);
        }
    }

    private async void SurfaceIceCandidateGenerated(object? sender, MediaIceEventArgs e)
    {
        try
        {
            await realtime.SendIceCandidateAsync(
                request.TargetType,
                request.TargetId,
                request.PeerUserId,
                e.Candidate,
                e.SdpMid,
                e.SdpMLineIndex,
                CancellationToken.None);
        }
        catch (HermesApiException)
        {
            // A dropped realtime connection ends the call; the media surface reports it.
        }
    }

    private async void RealtimeSignalReceived(object? sender, RealtimeSignalFrame frame)
    {
        if (frame.FromUserId != request.PeerUserId ||
            frame.TargetType != request.TargetType ||
            frame.TargetId != request.TargetId ||
            IsDisposed)
        {
            return;
        }

        try
        {
            await InvokeAsync(
                async _ =>
                {
                    if (frame.Type == "webrtc.offer" || frame.Type == "webrtc.answer")
                    {
                        if (frame.Sdp is not null)
                        {
                            string sdpType = frame.Type == "webrtc.offer" ? "offer" : "answer";
                            await surface.ApplyRemoteSdpAsync(sdpType, frame.Sdp);
                        }
                    }
                    else if (frame.Type == "webrtc.ice" && frame.Candidate is not null)
                    {
                        await surface.AddRemoteIceCandidateAsync(
                            frame.Candidate,
                            frame.SdpMid,
                            frame.SdpMLineIndex);
                    }
                },
                CancellationToken.None);
        }
        catch (InvalidOperationException)
        {
            // The media form closed before the signal reached the UI thread.
        }
    }

    private void SurfaceEnded(object? sender, EventArgs e) => Close();

    private void SurfaceFailed(object? sender, string message)
    {
        Text = $"Cuộc gọi Hermes - {message}";
    }
}
