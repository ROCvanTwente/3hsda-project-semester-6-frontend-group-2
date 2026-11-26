using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace StudyCord.Frontend.Pages.Admin;

[Authorize(Roles = "Admin")]
public class IndexModel : PageModel
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<IndexModel> _logger;

    public IndexModel(IHttpClientFactory httpClientFactory, ILogger<IndexModel> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public AdminOverviewViewModel Overview { get; set; } = new();
    public int CurrentAdminId { get; set; }

    public async Task OnGetAsync()
    {
        if (int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var adminId))
        {
            CurrentAdminId = adminId;
        }

        await LoadOverviewAsync();
    }

    private async Task LoadOverviewAsync()
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.GetAsync("api/admin/overview");
            if (response.IsSuccessStatusCode)
            {
                var json = await response.Content.ReadAsStringAsync();
                var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
                Overview = JsonSerializer.Deserialize<AdminOverviewViewModel>(json, options) ?? new();
            }
            else
            {
                TempData["ErrorMessage"] = "Kon beheergegevens niet ophalen (onvoldoende rechten of sessie verlopen).";
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij laden beheerderspaneel.");
            TempData["ErrorMessage"] = "Backend API is niet bereikbaar.";
        }
    }

    public async Task<IActionResult> OnPostToggleLockAsync(int userId)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.PostAsync($"api/admin/users/{userId}/toggle-lock", null);
            await SetFeedbackFromResponse(response, "Accountstatus bijgewerkt.");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij vergrendelen/ontgrendelen van gebruiker {UserId}.", userId);
            TempData["ErrorMessage"] = "Fout bij verbinden met server.";
        }

        return RedirectToPage();
    }

    public async Task<IActionResult> OnPostChangeRoleAsync(int userId, string newRole)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var content = new StringContent(JsonSerializer.Serialize(new { role = newRole }), Encoding.UTF8, "application/json");
            var response = await client.PutAsync($"api/admin/users/{userId}/role", content);
            await SetFeedbackFromResponse(response, "Gebruikersrol gewijzigd.");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij wijzigen rol van gebruiker {UserId}.", userId);
            TempData["ErrorMessage"] = "Fout bij verbinden met server.";
        }

        return RedirectToPage();
    }

    public async Task<IActionResult> OnPostDeleteUserAsync(int userId)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.DeleteAsync($"api/admin/users/{userId}");
            await SetFeedbackFromResponse(response, "Gebruiker verwijderd.");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij verwijderen van gebruiker {UserId}.", userId);
            TempData["ErrorMessage"] = "Fout bij verbinden met server.";
        }

        return RedirectToPage();
    }

    public async Task<IActionResult> OnPostDeleteServerAsync(int serverId)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.DeleteAsync($"api/admin/servers/{serverId}");
            await SetFeedbackFromResponse(response, "Studieruimte verwijderd.");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij verwijderen van server {ServerId}.", serverId);
            TempData["ErrorMessage"] = "Fout bij verbinden met server.";
        }

        return RedirectToPage();
    }

    private async Task SetFeedbackFromResponse(HttpResponseMessage response, string defaultSuccess)
    {
        var json = await response.Content.ReadAsStringAsync();
        string? msg = null;
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("message", out var prop))
            {
                msg = prop.GetString();
            }
        }
        catch { }

        if (response.IsSuccessStatusCode)
        {
            TempData["SuccessMessage"] = msg ?? defaultSuccess;
        }
        else
        {
            TempData["ErrorMessage"] = msg ?? "Actie mislukt.";
        }
    }
}

public class AdminStatsViewModel
{
    public int TotalUsers { get; set; }
    public int AdminCount { get; set; }
    public int LockedUsersCount { get; set; }
    public int OnlineUsersCount { get; set; }
    public int TotalServers { get; set; }
    public int TotalChannels { get; set; }
    public int TotalMessages { get; set; }
    public int TotalFriendships { get; set; }
}

public class AdminUserViewModel
{
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = "Student";
    public string AvailabilityStatus { get; set; } = "Online";
    public string? StudySubject { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? LastLoginAt { get; set; }
    public int FailedLoginAttempts { get; set; }
    public DateTime? LockoutEndUtc { get; set; }
    public bool IsLocked { get; set; }
}

public class AdminServerViewModel
{
    public int ServerId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string OwnerUsername { get; set; } = string.Empty;
    public int MembersCount { get; set; }
    public int ChannelsCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AdminOverviewViewModel
{
    public AdminStatsViewModel Stats { get; set; } = new();
    public List<AdminUserViewModel> Users { get; set; } = new();
    public List<AdminServerViewModel> Servers { get; set; } = new();
}
