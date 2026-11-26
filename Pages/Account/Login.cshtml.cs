using System.ComponentModel.DataAnnotations;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using StudyCord.Frontend.Services;

namespace StudyCord.Frontend.Pages.Account;

[AllowAnonymous]
public class LoginModel : PageModel
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<LoginModel> _logger;

    public LoginModel(IHttpClientFactory httpClientFactory, ILogger<LoginModel> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    [BindProperty]
    [Required(ErrorMessage = "Vul je gebruikersnaam of e-mailadres in.")]
    public string Identifier { get; set; } = string.Empty;

    [BindProperty]
    [Required(ErrorMessage = "Vul je wachtwoord in.")]
    [DataType(DataType.Password)]
    public string Password { get; set; } = string.Empty;

    [BindProperty]
    public bool RememberMe { get; set; }

    [BindProperty(SupportsGet = true)]
    public string? ReturnUrl { get; set; }

    public string? ErrorMessage { get; set; }

    public IActionResult OnGet(string? returnUrl = null)
    {
        if (User.Identity?.IsAuthenticated == true)
        {
            return RedirectToPage("/Index");
        }

        ReturnUrl = returnUrl;
        return Page();
    }

    public async Task<IActionResult> OnPostAsync()
    {
        if (!ModelState.IsValid)
        {
            return Page();
        }

        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var payload = new
            {
                identifier = Identifier.Trim(),
                password = Password,
                rememberMe = RememberMe
            };

            var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            var response = await client.PostAsync("api/auth/login", content);
            var responseJson = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                ErrorMessage = ExtractErrorMessage(responseJson) ?? "Inloggen mislukt. Controleer je gegevens.";
                return Page();
            }

            var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
            var auth = JsonSerializer.Deserialize<AuthApiResponse>(responseJson, options);
            if (auth == null || string.IsNullOrWhiteSpace(auth.Token))
            {
                ErrorMessage = "Ongeldig antwoord van de authenticatieserver.";
                return Page();
            }

            await AuthCookieHelper.SignInAsync(
                HttpContext,
                auth.User.UserId,
                auth.User.Username,
                auth.User.Email,
                auth.Token,
                auth.ExpiresAtUtc,
                RememberMe,
                auth.User.Role);

            if (!string.IsNullOrWhiteSpace(ReturnUrl) && Url.IsLocalUrl(ReturnUrl))
            {
                return LocalRedirect(ReturnUrl);
            }

            return RedirectToPage("/Index");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij inloggen voor gebruiker {Identifier}.", Identifier);
            ErrorMessage = "De StudyCord-server is tijdelijk niet bereikbaar. Probeer het later opnieuw.";
            return Page();
        }
    }

    private static string? ExtractErrorMessage(string json)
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
            // Negeer niet-JSON antwoorden
        }

        return null;
    }
}
