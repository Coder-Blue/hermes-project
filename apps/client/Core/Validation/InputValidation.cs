namespace client.Core.Validation;

internal static class InputValidation
{
    internal const int MinimumPasswordLength = 6;

    public static bool IsValidEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            return false;
        }

        string trimmed = email.Trim();
        if (trimmed.Contains(' '))
        {
            return false;
        }

        int atIndex = trimmed.IndexOf('@');
        int lastDotIndex = trimmed.LastIndexOf('.');
        return atIndex > 0
            && trimmed.IndexOf('@', atIndex + 1) < 0
            && lastDotIndex > atIndex + 1
            && lastDotIndex < trimmed.Length - 1;
    }

    public static bool IsValidPhoneNumber(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone))
        {
            return false;
        }

        int digitCount = 0;
        ReadOnlySpan<char> digits = phone.AsSpan();

        for (int i = 0; i < digits.Length; i++)
        {
            char character = digits[i];
            if (char.IsDigit(character))
            {
                digitCount++;
            }
            else if (character is not (' ' or '-' or '(' or ')' or '+') || (character == '+' && i > 0))
            {
                return false;
            }
        }

        return digitCount is >= 7 and <= 15;
    }
}
