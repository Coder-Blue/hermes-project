namespace client.Application.Contracts;

public sealed record PublicUserDto(
    string Id,
    string? Email,
    string? PhoneNumber,
    string SignInProvider,
    string? DisplayName,
    bool IsAgeVerified,
    bool IsSuspended,
    string CreatedAt,
    string UpdatedAt);

public sealed record AuthSessionResponse(PublicUserDto User, bool NeedsAgeVerification);

public sealed record VerifyAgeRequest(string BirthDate, string DisplayName);

public sealed record AgeRangeDto(int Min, int Max);

public sealed record DatePreferencesDto(
    AgeRangeDto? AgeRange,
    IReadOnlyList<string> Genders,
    IReadOnlyList<string> Languages,
    IReadOnlyList<string> Interests,
    string? Smoking);

public sealed record DateModeDto(
    bool Enabled,
    IReadOnlyList<string> MatchableFields,
    DatePreferencesDto Preferences);

public sealed record ProfileDto(
    string UserId,
    string? Bio,
    string? AvatarUrl,
    string? Gender,
    IReadOnlyList<string> Languages,
    IReadOnlyList<string> Interests,
    string? Smoking,
    DateModeDto DateMode,
    string CreatedAt,
    string UpdatedAt);

public sealed record ProfileResponse(ProfileDto Profile);

public sealed record DatePreferencesPatch(
    AgeRangeDto? AgeRange,
    IReadOnlyList<string>? Genders,
    IReadOnlyList<string>? Languages,
    IReadOnlyList<string>? Interests,
    string? Smoking);

public sealed record DateModePatch(
    bool? Enabled,
    IReadOnlyList<string>? MatchableFields,
    DatePreferencesPatch? Preferences);

public sealed record PatchProfileRequest(
    string? Bio,
    string? AvatarUrl,
    string? Gender,
    IReadOnlyList<string>? Languages,
    IReadOnlyList<string>? Interests,
    string? Smoking,
    DateModePatch? DateMode);
