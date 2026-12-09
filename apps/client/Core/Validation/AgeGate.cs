namespace client.Core.Validation;

internal static class AgeGate
{
    public static bool IsAtLeastYears(DateOnly dateOfBirth, DateOnly today, int minimumAge)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(minimumAge);

        if (dateOfBirth > today)
        {
            return false;
        }

        int age = today.Year - dateOfBirth.Year;
        if (dateOfBirth > today.AddYears(-age))
        {
            age--;
        }

        return age >= minimumAge;
    }
}
