using client.Application.Contracts;
using client.Infrastructure.Http;

namespace client.Main.Views.Chats;

partial class ChatsView
{
    private void StartReplyToMessage(ChatMessage message)
    {
        replyingToMessage = message;
        lblReplyBannerTitle.Text = message.IsOutgoing ? "Đang trả lời chính mình" : $"Đang trả lời {message.SenderName}";
        lblReplyBannerSnippet.Text = message.Text;
        pnlReplyBanner.Visible = true;
        RefreshFeedAfterBannerChange();
        txtMessage.Focus();
    }

    private void CancelReplyMode()
    {
        replyingToMessage = null;
        pnlReplyBanner.Visible = false;
        RefreshFeedAfterBannerChange();
    }

    private void RefreshFeedAfterBannerChange()
    {
        PerformLayout();
        RenderMessageFeed();
        if (!IsHandleCreated)
        {
            return;
        }

        BeginInvoke(() =>
        {
            PerformLayout();
            RenderMessageFeed();
        });
    }

    private async Task SendCurrentMessageAsync()
    {
        string text = txtMessage.Text.Trim();
        if (string.IsNullOrWhiteSpace(text))
        {
            return;
        }

        if (activeConversation.Id.Length == 0)
        {
            ShowInfoDialog("Hãy chọn một cuộc trò chuyện trước khi gửi tin nhắn.", "Trò chuyện");
            return;
        }

        string? replyLabel = null;
        string? replyQuote = null;
        if (replyingToMessage is not null)
        {
            replyLabel = replyingToMessage.IsOutgoing ? "Bạn đã trả lời chính mình" : $"Bạn đã trả lời {replyingToMessage.SenderName}";
            replyQuote = replyingToMessage.Text;
        }

        if (api is null)
        {
            AppendOutgoingMessage(text, replyLabel, replyQuote, isVoice: false, voiceDuration: null);
            txtMessage.Text = string.Empty;
            CancelReplyMode();
            return;
        }

        btnSend.Enabled = false;

        try
        {
            MessageResponse response = await api.SendMessageAsync(
                activeConversation.Id,
                new SendMessageRequest(text),
                CancellationToken.None);

            AppendOutgoingMessage(
                text,
                replyLabel,
                replyQuote,
                isVoice: false,
                voiceDuration: null,
                response.Message.Id);

            txtMessage.Text = string.Empty;
            CancelReplyMode();
        }
        catch (HermesApiException error)
        {
            ShowInfoDialog(error.Message, "Không thể gửi tin nhắn");
        }
        catch (HttpRequestException)
        {
            ShowInfoDialog(
                "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.",
                "Không thể gửi tin nhắn");
        }
        finally
        {
            btnSend.Enabled = true;
        }
    }

    private void AppendOutgoingMessage(
        string text,
        string? replyLabel,
        string? replyQuote,
        bool isVoice,
        string? voiceDuration,
        string? messageId = null)
    {
        foreach (ChatMessage existing in activeConversation.Messages)
        {
            if (existing.IsOutgoing)
            {
                existing.DeliveryStatus = null;
            }
        }

        activeConversation.Messages.Add(new ChatMessage
        {
            Id = messageId ?? Guid.NewGuid().ToString("N"),
            SenderName = "Bạn",
            SenderInitials = "BN",
            SenderAvatarColor = PrimaryAccentColor,
            IsOutgoing = true,
            ReplyLabel = replyLabel,
            ReplyQuoteText = replyQuote,
            Text = text,
            IsVoiceMessage = isVoice,
            VoiceDuration = voiceDuration,
            DeliveryStatus = "Đã gửi",
            SearchTimestamp = "Vừa xong",
        });

        activeConversation.LastPreview = $"Bạn: {text}";
        activeConversation.Timestamp = "Vừa xong";
        RenderConversationList();
        RenderMessageFeed();
    }

    private void ToggleMessageReaction(ChatMessage message, string reaction)
    {
        message.Reaction = string.Equals(message.Reaction, reaction, StringComparison.Ordinal) ? null : reaction;
        RenderMessageFeed();
    }

    private void EditMessage(ChatMessage message)
    {
        string? updated = ChatDialogs.PromptText(this, "Chỉnh sửa tin nhắn", "Nhập nội dung mới:", message.Text);
        if (string.IsNullOrWhiteSpace(updated) || updated == message.Text)
        {
            return;
        }

        message.Text = updated;
        message.IsEdited = true;
        RenderMessageFeed();
    }

    private void RecallMessage(ChatMessage message)
    {
        message.IsRecalled = true;
        message.Text = "Tin nhắn đã được thu hồi";
        message.Reaction = null;
        RenderMessageFeed();
    }

    private void ForwardMessage(ChatMessage message)
    {
        List<ChatConversation> targets = conversations.Where(c => !ReferenceEquals(c, activeConversation)).ToList();
        ChatConversation? target = ChatDialogs.PromptForwardTarget(this, targets);
        if (target is null)
        {
            return;
        }

        target.Messages.Add(new ChatMessage
        {
            SenderName = "Bạn",
            SenderInitials = "BN",
            SenderAvatarColor = PrimaryAccentColor,
            IsOutgoing = true,
            Text = $"[Chuyển tiếp] {message.Text}",
            DeliveryStatus = "Đã gửi",
            SearchTimestamp = "Vừa xong",
        });
        target.LastPreview = $"Bạn: {message.Text}";
        target.Timestamp = "Vừa xong";
        RenderConversationList();
        ShowInfoDialog($"Đã chuyển tiếp tin nhắn tới {target.Name}.", "Chuyển tiếp");
    }

    private void PinMessage(ChatMessage message)
    {
        activeConversation.PinnedSender = message.SenderName;
        activeConversation.PinnedContent = message.Text;
        UpdatePinnedMessageBar();
    }

    private void ActiveProfileHeader_Click(object? sender, EventArgs e)
    {
        if (activeConversation.IsGroup)
        {
            pnlChatInfo.Visible = true;
            CloseChatSearch();
            UpdateInfoButtonHighlight();
            return;
        }

        OpenActiveProfileDialog();
    }

    private void OpenActiveProfileDialog()
    {
        if (ShowDialogOverride is not null)
        {
            ShowDialogOverride($"Hồ sơ của {activeConversation.Name} ({activeConversation.UsernameHandle})", "Thông tin cá nhân");
            return;
        }

        ChatDialogs.ShowProfileDialog(this, activeConversation, () => btnVideoCall_Click(this, EventArgs.Empty));
    }

    private void txtSearchChats_TextChanged(object? sender, EventArgs e) => RenderConversationList();

    private async void btnVideoCall_Click(object? sender, EventArgs e)
    {
        if (api is null || activeConversation.PartnerUserId.Length == 0)
        {
            ShowInfoDialog($"Đang bắt đầu cuộc gọi video với {activeConversation.Name}...", "Gọi video");
            return;
        }

        try
        {
            CallResponse response = await api.InviteCallAsync(
                new InviteCallRequest(activeConversation.PartnerUserId),
                CancellationToken.None);

            ShowInfoDialog(
                $"Đang đổ chuông cho {activeConversation.Name}.\nMã cuộc gọi: {response.Call?.Id ?? "không xác định"}",
                "Gọi video");
        }
        catch (HermesApiException error)
        {
            ShowInfoDialog(error.Message, "Không thể gọi");
        }
        catch (HttpRequestException)
        {
            ShowInfoDialog(
                "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.",
                "Không thể gọi");
        }
    }

    private void btnChatInfo_Click(object? sender, EventArgs e)
    {
        pnlChatInfo.Visible = !pnlChatInfo.Visible;
        UpdateInfoButtonHighlight();
        PerformLayout();
        RenderMessageFeed();
    }

    private void btnCancelReply_Click(object? sender, EventArgs e) => CancelReplyMode();

    private void btnAttach_Click(object? sender, EventArgs e)
    {
        using var dialog = new OpenFileDialog
        {
            Title = "Chọn tệp hoặc hình ảnh",
            Filter = "Tất cả tệp & ảnh|*.png;*.jpg;*.jpeg;*.gif;*.pdf;*.docx;*.zip;*.txt|Tất cả tệp|*.*",
        };

        if (dialog.ShowDialog(this) == DialogResult.OK)
        {
            string fileName = Path.GetFileName(dialog.FileName);
            AppendOutgoingMessage($"Đã gửi tệp đính kèm: {fileName}", null, null, isVoice: false, voiceDuration: null);
        }
    }

    private void btnVoice_Click(object? sender, EventArgs e)
    {
        isRecordingVoice = !isRecordingVoice;
        pnlVoiceBanner.Visible = isRecordingVoice;
        btnVoice.Image = GetIcon(isRecordingVoice ? "mic-red" : "mic");
        btnVoice.BackColor = isRecordingVoice ? Color.FromArgb(254, 226, 226) : QuickBtnBgColor;
        RefreshFeedAfterBannerChange();

        if (!isRecordingVoice)
        {
            AppendOutgoingMessage("Tin nhắn thoại (0:05)", null, null, isVoice: true, voiceDuration: "0:05");
        }
    }

    private void btnEmoji_Click(object? sender, EventArgs e) =>
        ShowInfoDialog("Bảng biểu tượng cảm xúc sẽ được kết nối sau.", "Biểu tượng cảm xúc");

    private async void btnSend_Click(object? sender, EventArgs e) =>
        await SendCurrentMessageAsync();

    private async void txtMessage_KeyDown(object? sender, KeyEventArgs e)
    {
        if (e.KeyCode == Keys.Enter && !e.Shift)
        {
            e.SuppressKeyPress = true;
            await SendCurrentMessageAsync();
        }
    }

    private void pnlMessageFeed_Resize(object? sender, EventArgs e)
    {
        if (IsHandleCreated && Visible)
        {
            RenderMessageFeed();
        }
    }
}
