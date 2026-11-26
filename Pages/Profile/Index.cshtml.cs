using System.ComponentModel.DataAnnotations;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using StudyCord.Frontend.Services;

namespace StudyCord.Frontend.Pages.Profile;

public class IndexModel : PageModel
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<IndexModel> _logger;

    public IndexModel(IHttpClientFactory httpClientFactory, IConfiguration configuration, ILogger<IndexModel> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _logger = logger;
        ApiBaseUrl = _configuration["ApiUrl"] ?? "http://localhost:5065/";
    }

    public string ApiBaseUrl { get; }

    public ProfileDto Profile { get; set; } = new();

    [BindProperty]
    [Required(ErrorMessage = "Gebruikersnaam is verplicht.")]
    [StringLength(50, MinimumLength = 3, ErrorMessage = "Gebruikersnaam moet tussen 3 en 50 tekens lang zijn.")]
    public string Username { get; set; } = string.Empty;

    [BindProperty]
    [MaxLength(100, ErrorMessage = "Persoonlijke status mag maximaal 100 tekens bevatten.")]
    public string? CustomStatus { get; set; }

    [BindProperty]
    public string AvailabilityStatus { get; set; } = "Online";

    [BindProperty]
    [MaxLength(500, ErrorMessage = "Bio mag maximaal 500 tekens bevatten.")]
    public string? Bio { get; set; }

    [BindProperty]
    [MaxLength(100, ErrorMessage = "Studierichting mag maximaal 100 tekens bevatten.")]
    public string? StudySubject { get; set; }

    [BindProperty]
    public IFormFile? AvatarFile { get; set; }

    public async Task<IActionResult> OnGetAsync()
    {
        await LoadProfileAsync();
        return Page();
    }

    private async Task LoadProfileAsync()
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.GetAsync("api/profile");
            if (response.IsSuccessStatusCode)
            {
                var json = await response.Content.ReadAsStringAsync();
                var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
                var profile = JsonSerializer.Deserialize<ProfileDto>(json, options);
                if (profile != null)
                {
                    Profile = profile;
                    Username = profile.Username;
                    CustomStatus = profile.CustomStatus;
                    AvailabilityStatus = string.IsNullOrEmpty(profile.AvailabilityStatus) ? "Online" : profile.AvailabilityStatus;
                    Bio = profile.Bio;
                    StudySubject = profile.StudySubject;
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij ophalen gebruikersprofiel.");
            TempData["ErrorMessage"] = "Kon profielgegevens niet ophalen van de server.";
        }
    }

    public async Task<IActionResult> OnPostUpdateProfileAsync()
    {
        if (string.IsNullOrWhiteSpace(Username) || Username.Trim().Length < 3 || Username.Trim().Length > 50)
        {
            TempData["ErrorMessage"] = "De gebruikersnaam moet tussen 3 en 50 tekens lang zijn.";
            await LoadProfileAsync();
            return Page();
        }

        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var payload = new
            {
                username = Username.Trim(),
                customStatus = CustomStatus?.Trim(),
                availabilityStatus = AvailabilityStatus?.Trim() ?? "Online",
                bio = Bio?.Trim(),
                studySubject = StudySubject?.Trim()
            };

            var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            var response = await client.PutAsync("api/profile", content);

            if (response.IsSuccessStatusCode)
            {
                var updatedJson = await response.Content.ReadAsStringAsync();
                var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
                var updatedProfile = JsonSerializer.Deserialize<ProfileDto>(updatedJson, options);
                if (updatedProfile != null && !string.IsNullOrWhiteSpace(updatedProfile.Token))
                {
                    await AuthCookieHelper.SignInAsync(
                        HttpContext,
                        updatedProfile.UserId,
                        updatedProfile.Username,
                        updatedProfile.Email,
                        updatedProfile.Token,
                        updatedProfile.ExpiresAtUtc ?? DateTime.UtcNow.AddHours(8),
                        rememberMe: false,
                        role: updatedProfile.Role);
                }

                TempData["SuccessMessage"] = "Je profielgegevens en beschikbaarheidsstatus zijn succesvol opgeslagen!";
                return RedirectToPage();
            }
            else
            {
                var errorJson = await response.Content.ReadAsStringAsync();
                try
                {
                    var doc = JsonDocument.Parse(errorJson);
                    if (doc.RootElement.TryGetProperty("message", out var msgProp))
                    {
                        TempData["ErrorMessage"] = msgProp.GetString();
                    }
                    else
                    {
                        TempData["ErrorMessage"] = "Bijwerken van profiel is mislukt.";
                    }
                }
                catch
                {
                    TempData["ErrorMessage"] = "Er trad een serverfout op bij het bijwerken van je profiel.";
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij opslaan profiel.");
            TempData["ErrorMessage"] = "Er kon geen verbinding worden gemaakt met de server.";
        }

        await LoadProfileAsync();
        return Page();
    }

    public async Task<IActionResult> OnPostUploadAvatarAsync()
    {
        if (AvatarFile == null || AvatarFile.Length == 0)
        {
            TempData["ErrorMessage"] = "Selecteer eerst een afbeeldingsbestand om te uploaden.";
            return RedirectToPage();
        }

        if (AvatarFile.Length > 5 * 1024 * 1024)
        {
            TempData["ErrorMessage"] = "Het bestand is te groot. De maximale grootte is 5 MB.";
            return RedirectToPage();
        }

        var allowed = new[] { ".png", ".jpg", ".jpeg", ".webp", ".gif" };
        var ext = Path.GetExtension(AvatarFile.FileName).ToLowerInvariant();
        if (!allowed.Contains(ext))
        {
            TempData["ErrorMessage"] = "Alleen afbeeldingsbestanden (.png, .jpg, .jpeg, .webp, .gif) zijn toegestaan.";
            return RedirectToPage();
        }

        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            using var formData = new MultipartFormDataContent();
            using var fileStream = AvatarFile.OpenReadStream();
            using var streamContent = new StreamContent(fileStream);
            streamContent.Headers.ContentType = new MediaTypeHeaderValue(AvatarFile.ContentType ?? "image/png");

            formData.Add(streamContent, "avatarFile", AvatarFile.FileName);

            var response = await client.PostAsync("api/profile/avatar", formData);
            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = "Profielfoto succesvol geüpload en opgeslagen!";
            }
            else
            {
                var errorJson = await response.Content.ReadAsStringAsync();
                TempData["ErrorMessage"] = "Uploaden van profielfoto is mislukt: " + errorJson;
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij uploaden profielfoto.");
            TempData["ErrorMessage"] = "Fout bij uploaden naar server.";
        }

        return RedirectToPage();
    }

    public async Task<IActionResult> OnPostRemoveAvatarAsync()
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.DeleteAsync("api/profile/avatar");
            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = "Profielfoto is verwijderd en hersteld naar standaard.";
            }
            else
            {
                TempData["ErrorMessage"] = "Kon profielfoto niet verwijderen.";
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij verwijderen profielfoto.");
            TempData["ErrorMessage"] = "Fout bij verbinden met de server.";
        }

        return RedirectToPage();
    }

    public async Task<IActionResult> OnPostQuickStatusAsync(string status)
    {
        if (string.IsNullOrWhiteSpace(status))
        {
            return RedirectToPage();
        }

        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var payload = new { availabilityStatus = status };
            var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            var response = await client.PutAsync("api/profile/status", content);

            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = $"Beschikbaarheidsstatus gewijzigd naar '{status}'!";
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij statuswissel.");
        }

        return RedirectToPage();
    }

    public async Task<IActionResult> OnPostChangePasswordAsync(
        string currentPassword,
        string newPassword,
        string confirmNewPassword)
    {
        if (string.IsNullOrEmpty(currentPassword) || string.IsNullOrEmpty(newPassword))
        {
            TempData["ErrorMessage"] = "Vul zowel je huidige als je nieuwe wachtwoord in.";
            return RedirectToPage();
        }

        if (newPassword != confirmNewPassword)
        {
            TempData["ErrorMessage"] = "De nieuwe wachtwoorden komen niet overeen.";
            return RedirectToPage();
        }

        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var payload = new
            {
                currentPassword,
                newPassword,
                confirmNewPassword
            };

            var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            var response = await client.PostAsync("api/auth/change-password", content);
            var json = await response.Content.ReadAsStringAsync();

            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = "Je wachtwoord is succesvol gewijzigd!";
            }
            else
            {
                try
                {
                    using var doc = JsonDocument.Parse(json);
                    if (doc.RootElement.TryGetProperty("message", out var msg))
                    {
                        TempData["ErrorMessage"] = msg.GetString();
                        return RedirectToPage();
                    }
                }
                catch { }
                TempData["ErrorMessage"] = "Wachtwoord wijzigen is mislukt.";
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij wijzigen wachtwoord.");
            TempData["ErrorMessage"] = "Kon geen verbinding maken met de server.";
        }

        return RedirectToPage();
    }

    public string GetFullAvatarUrl(string? relativeUrl)
    {
        if (string.IsNullOrWhiteSpace(relativeUrl))
        {
            return string.Empty;
        }

        if (relativeUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
            relativeUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            return relativeUrl;
        }

        return ApiBaseUrl.TrimEnd('/') + "/" + relativeUrl.TrimStart('/');
    }
}

public class ProfileDto
{
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = "Student";
    public string? AvatarUrl { get; set; }
    public string? CustomStatus { get; set; }
    public string AvailabilityStatus { get; set; } = "Online";
    public string? Bio { get; set; }
    public string? StudySubject { get; set; }
    public DateTime CreatedAt { get; set; }
    public string? Token { get; set; }
    public DateTime? ExpiresAtUtc { get; set; }
}
