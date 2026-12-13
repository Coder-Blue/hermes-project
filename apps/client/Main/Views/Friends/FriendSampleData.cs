using System.Globalization;
using System.Text;

namespace client.Main.Views.Friends;

public enum FriendsSection
{
    FriendsList,
    FriendRequests,
}

internal sealed class FriendItem
{
    public string UserId { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string Initials { get; set; } = string.Empty;

    public string Handle { get; set; } = string.Empty;

    public Color AvatarColor { get; set; }

    public bool IsOnline { get; set; }

    public bool IsNewFriend { get; set; }

    public string StatusText { get; set; } = "Đang hoạt động";
}

internal sealed class FriendRequestItem
{
    public string Name { get; set; } = string.Empty;

    public string Initials { get; set; } = string.Empty;

    public string Handle { get; set; } = string.Empty;

    public Color AvatarColor { get; set; }

    public string TimeText { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;
}

internal static class FriendSampleData
{
    public static List<FriendItem> CreateSampleFriends() =>
    [
        new FriendItem
        {
            Name = "An Nhiên",
            Initials = "AN",
            Handle = "@annhien",
            AvatarColor = Color.FromArgb(14, 165, 233),
            IsOnline = true,
            IsNewFriend = true,
            StatusText = "Đang hoạt động",
        },
        new FriendItem
        {
            Name = "Bảo Ngọc",
            Initials = "BN",
            Handle = "@baongoc",
            AvatarColor = Color.FromArgb(236, 72, 153),
            IsOnline = true,
            IsNewFriend = false,
            StatusText = "Đang hoạt động",
        },
        new FriendItem
        {
            Name = "Chí Dũng",
            Initials = "CD",
            Handle = "@chidung",
            AvatarColor = Color.FromArgb(245, 158, 11),
            IsOnline = false,
            IsNewFriend = false,
            StatusText = "Hoạt động 25 phút trước",
        },
        new FriendItem
        {
            Name = "Duy Khang",
            Initials = "DK",
            Handle = "@duykhang",
            AvatarColor = Color.FromArgb(99, 102, 241),
            IsOnline = true,
            IsNewFriend = false,
            StatusText = "Đang hoạt động",
        },
        new FriendItem
        {
            Name = "Gia Huy",
            Initials = "GH",
            Handle = "@giahuy",
            AvatarColor = Color.FromArgb(2, 132, 199),
            IsOnline = true,
            IsNewFriend = false,
            StatusText = "Đang hoạt động",
        },
        new FriendItem
        {
            Name = "Hải Đăng",
            Initials = "HD",
            Handle = "@haidang",
            AvatarColor = Color.FromArgb(20, 184, 166),
            IsOnline = false,
            IsNewFriend = false,
            StatusText = "Hoạt động 2 giờ trước",
        },
        new FriendItem
        {
            Name = "Linh Chi",
            Initials = "LC",
            Handle = "@linhchi",
            AvatarColor = Color.FromArgb(168, 85, 247),
            IsOnline = true,
            IsNewFriend = true,
            StatusText = "Đang hoạt động",
        },
        new FriendItem
        {
            Name = "Minh Anh",
            Initials = "MA",
            Handle = "@minhanh",
            AvatarColor = Color.FromArgb(233, 30, 99),
            IsOnline = true,
            IsNewFriend = false,
            StatusText = "Đang hoạt động",
        },
        new FriendItem
        {
            Name = "Ngọc Hân",
            Initials = "NH",
            Handle = "@ngochan",
            AvatarColor = Color.FromArgb(239, 68, 68),
            IsOnline = false,
            IsNewFriend = false,
            StatusText = "Hoạt động 1 giờ trước",
        },
        new FriendItem
        {
            Name = "Thảo Vy",
            Initials = "TV",
            Handle = "@thaovy",
            AvatarColor = Color.FromArgb(16, 185, 129),
            IsOnline = true,
            IsNewFriend = false,
            StatusText = "Đang hoạt động",
        },
    ];

    public static List<FriendRequestItem> CreateSampleReceivedRequests() =>
    [
        new FriendRequestItem
        {
            Name = "Hoàng Nam",
            Initials = "HN",
            Handle = "@hoangnam",
            AvatarColor = Color.FromArgb(59, 130, 246),
            TimeText = "2 giờ trước",
            Note = "Xin chào, mình học chung lớp NT106 nè!",
        },
        new FriendRequestItem
        {
            Name = "Khánh Linh",
            Initials = "KL",
            Handle = "@khanhlinh",
            AvatarColor = Color.FromArgb(236, 72, 153),
            TimeText = "Hôm qua",
            Note = "Kết bạn để tiện trao đổi bài tập nhóm nhé.",
        },
        new FriendRequestItem
        {
            Name = "Quốc Bảo",
            Initials = "QB",
            Handle = "@quocbao",
            AvatarColor = Color.FromArgb(16, 185, 129),
            TimeText = "3 ngày trước",
            Note = "Mình vừa gặp bạn ở phòng ghép ngẫu nhiên.",
        },
    ];

    public static List<FriendRequestItem> CreateSampleSentRequests() =>
    [
        new FriendRequestItem
        {
            Name = "Phương Anh",
            Initials = "PA",
            Handle = "@phuonganh",
            AvatarColor = Color.FromArgb(168, 85, 247),
            TimeText = "Hôm qua",
            Note = "Đã gửi lời mời kết bạn",
        },
        new FriendRequestItem
        {
            Name = "Tuấn Kiệt",
            Initials = "TK",
            Handle = "@tuankiet",
            AvatarColor = Color.FromArgb(245, 158, 11),
            TimeText = "4 ngày trước",
            Note = "Đã gửi lời mời kết bạn",
        },
    ];

    public static string GetGroupingLetter(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return "#";
        }

        char first = char.ToUpper(name.Trim()[0], CultureInfo.CurrentCulture);
        if (first == 'Đ')
        {
            return "D";
        }

        string decomposed = first.ToString().Normalize(NormalizationForm.FormD);
        foreach (char c in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
            {
                char upper = char.ToUpperInvariant(c);
                return char.IsLetter(upper) ? upper.ToString() : "#";
            }
        }

        return "#";
    }

    public static string BuildInitials(string name)
    {
        string[] parts = name.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 0)
        {
            return "HB";
        }

        if (parts.Length == 1)
        {
            return parts[0][..Math.Min(2, parts[0].Length)].ToUpperInvariant();
        }

        return string.Concat(char.ToUpperInvariant(parts[0][0]), char.ToUpperInvariant(parts[^1][0]));
    }
}
