using System.ComponentModel.DataAnnotations;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using StudyCord.Frontend.Services;

namespace StudyCord.Frontend.Pages.Account;

[AllowAnonymous]
public class RegisterModel : PageModel
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<RegisterModel> _logger;

    public RegisterModel(IHttpClientFactory httpClientFactory, ILogger<RegisterModel> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    [BindProperty]
    [Required(ErrorMessage = "Gebruikersnaam is verplicht.")]
    [StringLength(50, MinimumLength = 3, ErrorMessage = "Gebruikersnaam moet tussen 3 en 50 tekens lang zijn.")]
    [RegularExpression(@"^[a-zA-Z0-9_\-. ]+$", ErrorMessage = "Alleen letters, cijfers, spaties, _, - en . zijn toegestaan.")]
    public string Username { get; set; } = string.Empty;

    [BindProperty]
    [Required(ErrorMessage = "E-mailadres is verplicht.")]
    [EmailAddress(ErrorMessage = "Voer een geldig e-mailadres in.")]
    [MaxLength(256)]
    public string Email { get; set; } = string.Empty;

    [BindProperty]
    [MaxLength(100, ErrorMessage = "Studierichting mag maximaal 100 tekens bevatten.")]
    public string? StudySubject { get; set; }

    [BindProperty]
    [Required(ErrorMessage = "Wachtwoord is verplicht.")]
    [StringLength(100, MinimumLength = 8, ErrorMessage = "Wachtwoord moet minimaal 8 tekens lang zijn.")]
    [DataType(DataType.Password)]
    public string Password { get; set; } = string.Empty;

    [BindProperty]
    [Required(ErrorMessage = "Bevestig je wachtwoord.")]
    [Compare(nameof(Password), ErrorMessage = "De wachtwoorden komen niet overeen.")]
    [DataType(DataType.Password)]
    public string ConfirmPassword { get; set; } = string.Empty;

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
                username = Username.Trim(),
                email = Email.Trim(),
                password = Password,
                confirmPassword = ConfirmPassword,
                studySubject = StudySubject?.Trim()
            };

            var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            var response = await client.PostAsync("api/auth/register", content);
            var responseJson = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                ErrorMessage = ExtractErrorMessage(responseJson) ?? "Registreren is mislukt. Controleer je invoer.";
                return Page();
            }

            var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
            var auth = JsonSerializer.Deserialize<AuthApiResponse>(responseJson, options);
            if (auth == null || string.IsNullOrWhiteSpace(auth.Token))
            {
                ErrorMessage = "Ongeldig antwoord van de registratieserver.";
                return Page();
            }

            await AuthCookieHelper.SignInAsync(
                HttpContext,
                auth.User.UserId,
                auth.User.Username,
                auth.User.Email,
                auth.Token,
                auth.ExpiresAtUtc,
                rememberMe: false,
                role: auth.User.Role);

            TempData["SuccessMessage"] = $"Welkom bij StudyCord, {auth.User.Username}! Je account is aangemaakt en beveiligd.";

            if (!string.IsNullOrWhiteSpace(ReturnUrl) && Url.IsLocalUrl(ReturnUrl))
            {
                return LocalRedirect(ReturnUrl);
            }

            return RedirectToPage("/Index");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij registratie van gebruiker {Username}.", Username);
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
