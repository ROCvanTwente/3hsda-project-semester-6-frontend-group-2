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
    [Required(ErrorMessage = "Username is required.")]
    [StringLength(50, MinimumLength = 3, ErrorMessage = "Username must be between 3 and 50 characters.")]
    public string Username { get; set; } = string.Empty;

    [BindProperty]
    [MaxLength(100, ErrorMessage = "Custom status cannot exceed 100 characters.")]
    public string? CustomStatus { get; set; }

    [BindProperty]
    public string AvailabilityStatus { get; set; } = "Online";

    [BindProperty]
    [MaxLength(500, ErrorMessage = "Biography cannot exceed 500 characters.")]
    public string? Bio { get; set; }

    [BindProperty]
    [MaxLength(100, ErrorMessage = "Study subject cannot exceed 100 characters.")]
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
            _logger.LogError(ex, "Error fetching user profile.");
            TempData["ErrorMessage"] = "Could not load profile details from the server.";
        }
    }

    public async Task<IActionResult> OnPostUpdateProfileAsync()
    {
        if (string.IsNullOrWhiteSpace(Username) || Username.Trim().Length < 3 || Username.Trim().Length > 50)
        {
            TempData["ErrorMessage"] = "Username must be between 3 and 50 characters.";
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

                TempData["SuccessMessage"] = "Your profile details and availability status have been saved!";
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
                        TempData["ErrorMessage"] = "Failed to update profile.";
                    }
                }
                catch
                {
                    TempData["ErrorMessage"] = "A server error occurred while updating your profile.";
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error saving profile.");
            TempData["ErrorMessage"] = "Could not connect to the server.";
        }

        await LoadProfileAsync();
        return Page();
    }

    public async Task<IActionResult> OnPostUploadAvatarAsync()
    {
        if (AvatarFile == null || AvatarFile.Length == 0)
        {
            TempData["ErrorMessage"] = "Please select an image file to upload.";
            return RedirectToPage();
        }

        if (AvatarFile.Length > 5 * 1024 * 1024)
        {
            TempData["ErrorMessage"] = "The file is too large. Maximum allowed size is 5 MB.";
            return RedirectToPage();
        }

        var allowed = new[] { ".png", ".jpg", ".jpeg", ".webp", ".gif" };
        var ext = Path.GetExtension(AvatarFile.FileName).ToLowerInvariant();
        if (!allowed.Contains(ext))
        {
            TempData["ErrorMessage"] = "Only image files (.png, .jpg, .jpeg, .webp, .gif) are allowed.";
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
                TempData["SuccessMessage"] = "Profile picture uploaded and saved successfully!";
            }
            else
            {
                var errorJson = await response.Content.ReadAsStringAsync();
                TempData["ErrorMessage"] = "Failed to upload profile picture: " + errorJson;
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error uploading profile picture.");
            TempData["ErrorMessage"] = "Error uploading file to the server.";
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
                TempData["SuccessMessage"] = "Profile picture removed and reset to default.";
            }
            else
            {
                TempData["ErrorMessage"] = "Could not remove profile picture.";
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error removing profile picture.");
            TempData["ErrorMessage"] = "Error connecting to the server.";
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
                TempData["SuccessMessage"] = $"Availability status changed to '{status}'!";
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating quick status.");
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
            TempData["ErrorMessage"] = "Please enter both your current and new password.";
            return RedirectToPage();
        }

        if (newPassword != confirmNewPassword)
        {
            TempData["ErrorMessage"] = "The new passwords do not match.";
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
                TempData["SuccessMessage"] = "Your password has been updated successfully!";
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
                TempData["ErrorMessage"] = "Failed to update password.";
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error changing password.");
            TempData["ErrorMessage"] = "Could not connect to the server.";
        }

        return RedirectToPage();
    }

    public async Task<IActionResult> OnPostDeleteAccountAsync(
        string deleteCurrentPassword,
        string deleteConfirmationText)
    {
        if (string.IsNullOrWhiteSpace(deleteCurrentPassword))
        {
            TempData["ErrorMessage"] = "Please enter your current password to confirm your identity.";
            return RedirectToPage();
        }

        var trimmedConfirmation = deleteConfirmationText?.Trim();
        if (!string.Equals(trimmedConfirmation, "DELETE", StringComparison.OrdinalIgnoreCase))
        {
            TempData["ErrorMessage"] = "Please type DELETE to confirm permanent account deletion.";
            return RedirectToPage();
        }

        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var payload = new
            {
                currentPassword = deleteCurrentPassword,
                confirmationText = trimmedConfirmation!
            };

            var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            var response = await client.PostAsync("api/auth/delete-account", content);
            var json = await response.Content.ReadAsStringAsync();

            if (response.IsSuccessStatusCode)
            {
                await AuthCookieHelper.SignOutAsync(HttpContext);
                TempData["AuthNotice"] = "Your StudyCord account has been permanently deleted.";
                return RedirectToPage("/Account/Login");
            }

            TempData["ErrorMessage"] = Account.AuthApiErrorParser.ExtractMessage(json) ?? "Unable to delete your account.";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting own account.");
            TempData["ErrorMessage"] = "Could not connect to the server.";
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
