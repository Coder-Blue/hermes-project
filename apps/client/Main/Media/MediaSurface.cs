using System.Text.Json;
using client.Application.Contracts;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace client.Main.Media;

internal sealed record MediaSdpEventArgs(string SdpType, string Sdp);

internal sealed record MediaIceEventArgs(string Candidate, string? SdpMid, int? SdpMLineIndex);

internal sealed record MediaChatEventArgs(string Body);

internal sealed class MediaSurface : UserControl
{
    private WebView2? webView;

    public MediaSurface()
    {
        BackColor = Color.FromArgb(15, 23, 42);
        Dock = DockStyle.Fill;
    }

    public event EventHandler? Ready;

    public event EventHandler<MediaSdpEventArgs>? SdpGenerated;

    public event EventHandler<MediaIceEventArgs>? IceCandidateGenerated;

    public event EventHandler<MediaQualitySample>? QualityMeasured;

    public event EventHandler<MediaQualityLevel>? QualityLevelReported;

    public event EventHandler? BlockRequested;

    public event EventHandler? ReportRequested;

    public event EventHandler? FriendRequested;

    public event EventHandler<MediaChatEventArgs>? ChatSendRequested;

    public event EventHandler? Ended;

    public event EventHandler<string>? Failed;

    public async Task InitializeAsync()
    {
        if (webView is not null)
        {
            return;
        }

        webView = new WebView2
        {
            DefaultBackgroundColor = Color.FromArgb(15, 23, 42),
            Dock = DockStyle.Fill,
        };
        Controls.Add(webView);

        // Native clicks do not count as page gestures, so allow remote call audio to autoplay.
        var environmentOptions = new CoreWebView2EnvironmentOptions(
            "--autoplay-policy=no-user-gesture-required");

        await webView.EnsureCoreWebView2Async(
            await CoreWebView2Environment.CreateAsync(
                userDataFolder: Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "Hermes",
                    "WebView2"),
                options: environmentOptions));
        CoreWebView2 core = webView.CoreWebView2;
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsZoomControlEnabled = false;
        core.PermissionRequested += CorePermissionRequested;
        core.WebMessageReceived += WebMessageReceived;
        core.NavigationStarting += CoreNavigationStarting;
        core.NewWindowRequested += CoreNewWindowRequested;

        string mediaFolder = Path.Combine(AppContext.BaseDirectory, "Assets", "Media");
        core.SetVirtualHostNameToFolderMapping(
            "hermes.media",
            mediaFolder,
            CoreWebView2HostResourceAccessKind.Allow);
        core.Navigate("https://hermes.media/index.html");
    }

    public Task StartPeerAsync(
        IReadOnlyList<IceServerDto> iceServers,
        string role,
        string targetType,
        string targetId,
        string toUserId)
    {
        Post(
            new MediaStartPeerMessage(
                1,
                "start-peer",
                iceServers,
                role,
                targetType,
                targetId,
                toUserId),
            MediaBridgeJsonContext.Default.MediaStartPeerMessage);

        return Task.CompletedTask;
    }

    public Task StartLiveKitAsync(string url, string token)
    {
        Post(
            new MediaStartLiveKitMessage(1, "start-livekit", url, token),
            MediaBridgeJsonContext.Default.MediaStartLiveKitMessage);

        return Task.CompletedTask;
    }

    public Task ApplyRemoteSdpAsync(string sdpType, string sdp)
    {
        Post(
            new MediaRemoteSdpMessage(1, "remote-sdp", sdpType, sdp),
            MediaBridgeJsonContext.Default.MediaRemoteSdpMessage);

        return Task.CompletedTask;
    }

    public Task AddRemoteIceCandidateAsync(string candidate, string? sdpMid, int? sdpMLineIndex)
    {
        Post(
            new MediaRemoteIceMessage(1, "remote-ice", candidate, sdpMid, sdpMLineIndex),
            MediaBridgeJsonContext.Default.MediaRemoteIceMessage);

        return Task.CompletedTask;
    }

    public Task SetMutedAsync(bool muted)
    {
        Post(
            new MediaToggleMessage(1, "set-muted", muted, null),
            MediaBridgeJsonContext.Default.MediaToggleMessage);

        return Task.CompletedTask;
    }

    public Task SetCameraEnabledAsync(bool enabled)
    {
        Post(
            new MediaToggleMessage(1, "set-camera", null, enabled),
            MediaBridgeJsonContext.Default.MediaToggleMessage);

        return Task.CompletedTask;
    }

    public Task SendQualityAsync(MediaQualityLevel level, bool downgrade)
    {
        if (webView?.CoreWebView2 is null)
        {
            return Task.CompletedTask;
        }

        string value = level switch
        {
            MediaQualityLevel.Good => "good",
            MediaQualityLevel.Fair => "fair",
            MediaQualityLevel.Poor => "poor",
            _ => "unknown",
        };

        Post(
            new MediaQualityMessage(1, "quality", value, downgrade),
            MediaBridgeJsonContext.Default.MediaQualityMessage);

        return Task.CompletedTask;
    }

    public Task SendChatMessageAsync(string fromUserId, string body, string sentAt)
    {
        Post(
            new MediaChatMessage(1, "chat-message", fromUserId, body, sentAt),
            MediaBridgeJsonContext.Default.MediaChatMessage);

        return Task.CompletedTask;
    }

    public Task StopAsync()
    {
        if (webView?.CoreWebView2 is not null)
        {
            Post(
                new MediaSimpleMessage(1, "stop"),
                MediaBridgeJsonContext.Default.MediaSimpleMessage);
        }

        return Task.CompletedTask;
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            webView?.Dispose();
            webView = null;
        }

        base.Dispose(disposing);
    }

    private void Post<TMessage>(
        TMessage message,
        System.Text.Json.Serialization.Metadata.JsonTypeInfo<TMessage> typeInfo)
    {
        CoreWebView2? core = webView?.CoreWebView2;

        if (core is null)
        {
            throw new InvalidOperationException("Media surface is not initialized.");
        }

        string json = JsonSerializer.Serialize(message, typeInfo);
        core.PostWebMessageAsJson(json);
    }

    private void CorePermissionRequested(object? sender, CoreWebView2PermissionRequestedEventArgs e)
    {
        bool isMediaPermission =
            e.PermissionKind is CoreWebView2PermissionKind.Camera
            or CoreWebView2PermissionKind.Microphone;

        e.State = isMediaPermission && MediaOrigin.IsAllowed(e.Uri)
            ? CoreWebView2PermissionState.Allow
            : CoreWebView2PermissionState.Deny;
        e.Handled = true;
    }

    private void CoreNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs e)
    {
        if (!MediaOrigin.IsAllowed(e.Uri))
        {
            e.Cancel = true;
        }
    }

    private static void CoreNewWindowRequested(
        object? sender,
        CoreWebView2NewWindowRequestedEventArgs e) => e.Handled = true;

    private void WebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!MediaOrigin.IsAllowed(e.Source))
        {
            return;
        }

        switch (MediaBridgeProtocol.Parse(e.WebMessageAsJson))
        {
            case MediaBridgeReady:
                Ready?.Invoke(this, EventArgs.Empty);
                break;
            case MediaBridgeSdp sdp:
                SdpGenerated?.Invoke(this, new MediaSdpEventArgs(sdp.SdpType, sdp.Sdp));
                break;
            case MediaBridgeIce ice:
                IceCandidateGenerated?.Invoke(
                    this,
                    new MediaIceEventArgs(ice.Candidate, ice.SdpMid, ice.SdpMLineIndex));
                break;
            case MediaBridgeQualityMetrics metrics:
                QualityMeasured?.Invoke(
                    this,
                    new MediaQualitySample(metrics.LossRatio, metrics.RttMs, metrics.JitterMs));
                break;
            case MediaBridgeQualityLevel quality:
                QualityLevelReported?.Invoke(this, quality.Level);
                break;
            case MediaBridgeBlockRequest:
                BlockRequested?.Invoke(this, EventArgs.Empty);
                break;
            case MediaBridgeReportRequest:
                ReportRequested?.Invoke(this, EventArgs.Empty);
                break;
            case MediaBridgeFriendRequest:
                FriendRequested?.Invoke(this, EventArgs.Empty);
                break;
            case MediaBridgeChatSend chat:
                ChatSendRequested?.Invoke(this, new MediaChatEventArgs(chat.Body));
                break;
            case MediaBridgeEnded:
                Ended?.Invoke(this, EventArgs.Empty);
                break;
            case MediaBridgeError error:
                Failed?.Invoke(this, error.Message);
                break;
        }
    }
}
