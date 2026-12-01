using System.Text.Json;

namespace StudyCord.Frontend.Pages.Account;

public class AuthUserResponse
{
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = "Student";
    public string? AvatarUrl { get; set; }
    public string AvailabilityStatus { get; set; } = "Online";
    public string? CustomStatus { get; set; }
}

public class AuthApiResponse
{
    public string Token { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public AuthUserResponse User { get; set; } = new();
}

public static class AuthApiErrorParser
{
    public static string? ExtractMessage(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("message", out var msg))
            {
                return msg.GetString();
            }
        }
        catch
        {
        }

        return null;
    }
}
