using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

namespace StudyCord.Frontend.Services;

/// <summary>
/// Beheert de veilige HttpOnly authenticatiecookie inclusief het JWT-token en de gebruikersrol.
/// </summary>
public static class AuthCookieHelper
{
    public static async Task SignInAsync(
        HttpContext httpContext,
        int userId,
        string username,
        string email,
        string token,
        DateTime expiresAtUtc,
        bool rememberMe = false,
        string role = "Student")
    {
        var normalizedRole = string.IsNullOrWhiteSpace(role) ? "Student" : role;

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Name, username),
            new(ClaimTypes.Email, email),
            new(ClaimTypes.Role, normalizedRole)
        };

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        var principal = new ClaimsPrincipal(identity);

        var authProperties = new AuthenticationProperties
        {
            IsPersistent = rememberMe,
            AllowRefresh = true,
            ExpiresUtc = new DateTimeOffset(expiresAtUtc, TimeSpan.Zero)
        };

        authProperties.StoreTokens(new[]
        {
            new AuthenticationToken { Name = "access_token", Value = token }
        });

        await httpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            authProperties);
    }

    public static Task SignOutAsync(HttpContext httpContext) =>
        httpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
}
