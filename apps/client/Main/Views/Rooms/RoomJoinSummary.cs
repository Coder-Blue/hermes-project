namespace client.Main.Views.Rooms;

internal sealed record RoomsJoinRequest(
    RoomsMatchMode Mode,
    int MaxParticipants,
    string RoomCode,
    string? DatePreference);

internal enum RoomsMatchMode
{
    Single,
    Group,
    Date,
}

internal static class RoomJoinSummary
{
    internal const string SingleLabel = "Ghép đơn";
    internal const string GroupLabel = "Ghép nhiều";
    internal const string DateLabel = "Chế độ hẹn hò";

    internal static readonly string[] ModeLabels = [SingleLabel, GroupLabel, DateLabel];

    public static RoomsMatchMode FromIndex(int selectedIndex) => selectedIndex switch
    {
        1 => RoomsMatchMode.Group,
        2 => RoomsMatchMode.Date,
        _ => RoomsMatchMode.Single,
    };

    public static string Format(
        RoomsMatchMode mode,
        string? participantCount,
        string? datePreference,
        string camera,
        string microphone,
        string speaker)
    {
        string modeDetail = mode switch
        {
            RoomsMatchMode.Group => $"{GroupLabel} ({participantCount})",
            RoomsMatchMode.Date => $"{DateLabel} (Tìm kiếm: {datePreference})",
            _ => SingleLabel,
        };

        return $"Chế độ: {modeDetail}\n"
            + $"Camera: {camera}\n"
            + $"Micro: {microphone}\n"
            + $"Loa: {speaker}";
    }
}
