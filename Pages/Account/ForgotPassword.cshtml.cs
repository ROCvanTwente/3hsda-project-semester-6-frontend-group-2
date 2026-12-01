using System.ComponentModel.DataAnnotations;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace StudyCord.Frontend.Pages.Account;

[AllowAnonymous]
public class ForgotPasswordModel : PageModel
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<ForgotPasswordModel> _logger;

    public ForgotPasswordModel(IHttpClientFactory httpClientFactory, ILogger<ForgotPasswordModel> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    [BindProperty]
    [Required(ErrorMessage = "Please enter your email address.")]
    [EmailAddress(ErrorMessage = "Please enter a valid email address.")]
    public string Email { get; set; } = string.Empty;

    public string? SuccessMessage { get; set; }
    public string? ErrorMessage { get; set; }

    public string? DevInboxRecipient { get; set; }
    public string? DevInboxSubject { get; set; }
    public string? DevInboxToken { get; set; }

    public IActionResult OnGet()
    {
        if (User.Identity?.IsAuthenticated == true)
        {
            return RedirectToPage("/Index");
        }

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
            var payload = new { email = Email.Trim() };
            var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            var response = await client.PostAsync("api/auth/forgot-password", content);
            var responseJson = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                ErrorMessage = AuthApiErrorParser.ExtractMessage(responseJson) ?? "Could not process your password reset request.";
                return Page();
            }

            using var doc = JsonDocument.Parse(responseJson);
            SuccessMessage = doc.RootElement.TryGetProperty("message", out var msgProp)
                ? msgProp.GetString()
                : "If an account with that email address exists, password reset instructions have been sent.";

            if (doc.RootElement.TryGetProperty("devInbox", out var devInbox) && devInbox.ValueKind == JsonValueKind.Object)
            {
                DevInboxRecipient = devInbox.TryGetProperty("recipient", out var rec) ? rec.GetString() : Email.Trim();
                DevInboxSubject = devInbox.TryGetProperty("subject", out var subj) ? subj.GetString() : "StudyCord - Reset your password";
                DevInboxToken = devInbox.TryGetProperty("token", out var tok) ? tok.GetString() : null;
            }

            return Page();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error requesting password reset for {Email}.", Email);
            ErrorMessage = "The StudyCord server is temporarily unavailable. Please try again later.";
            return Page();
        }
    }
}
