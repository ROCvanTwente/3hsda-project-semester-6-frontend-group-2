using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace StudyCord.Frontend.Pages.Friends;

public class IndexModel : PageModel
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<IndexModel> _logger;

    public IndexModel(IHttpClientFactory httpClientFactory, ILogger<IndexModel> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public List<FriendViewModel> AllFriends { get; set; } = new();
    public List<FriendViewModel> DisplayedFriends { get; set; } = new();

    public int OnlineCount { get; set; }
    public int AcceptedCount { get; set; }
    public int PendingCount { get; set; }
    public int BlockedCount { get; set; }

    [BindProperty(SupportsGet = true)]
    public string ActiveTab { get; set; } = "all"; // "online", "all", "pending", "blocked", "add"

    [BindProperty(SupportsGet = true)]
    public string? SearchQuery { get; set; }

    // Zoekresultaten voor tab "+ Vriend toevoegen"
    public List<UserSearchResultViewModel> SuggestedUsers { get; set; } = new();

    public async Task OnGetAsync()
    {
        await LoadFriendsAsync();
        await LoadSuggestedUsersAsync();
    }

    private async Task LoadFriendsAsync()
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.GetAsync("api/friends");

            if (response.IsSuccessStatusCode)
            {
                var json = await response.Content.ReadAsStringAsync();
                var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
                var list = JsonSerializer.Deserialize<List<FriendViewModel>>(json, options);
                if (list != null)
                {
                    AllFriends = list;
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Kan vrienden niet van API ophalen.");
        }

        // Tellers berekenen
        OnlineCount = AllFriends.Count(f => f.FriendshipStatus == "Accepted" && f.OnlineStatus == "Online");
        AcceptedCount = AllFriends.Count(f => f.FriendshipStatus == "Accepted");
        PendingCount = AllFriends.Count(f => f.FriendshipStatus == "Pending");
        BlockedCount = AllFriends.Count(f => f.FriendshipStatus == "Blocked");

        // Filter op actieve tab
        var query = ActiveTab.ToLower() switch
        {
            "online" => AllFriends.Where(f => f.FriendshipStatus == "Accepted" && f.OnlineStatus == "Online"),
            "pending" => AllFriends.Where(f => f.FriendshipStatus == "Pending"),
            "blocked" => AllFriends.Where(f => f.FriendshipStatus == "Blocked"),
            "add" => Enumerable.Empty<FriendViewModel>(),
            _ => AllFriends.Where(f => f.FriendshipStatus == "Accepted")
        };

        // Filter op zoekterm
        if (!string.IsNullOrWhiteSpace(SearchQuery))
        {
            query = query.Where(f => f.Username.Contains(SearchQuery, StringComparison.OrdinalIgnoreCase) ||
                                     f.Activity.Contains(SearchQuery, StringComparison.OrdinalIgnoreCase));
        }

        DisplayedFriends = query.ToList();
    }

    private async Task LoadSuggestedUsersAsync()
    {
        if (ActiveTab.ToLower() != "add") return;

        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            // Haal zoekresultaten op voor alle beschikbare studiegenoten
            var response = await client.GetAsync("api/friends/search?query=");
            if (response.IsSuccessStatusCode)
            {
                var json = await response.Content.ReadAsStringAsync();
                var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
                var results = JsonSerializer.Deserialize<List<UserSearchResultViewModel>>(json, options);
                if (results != null)
                {
                    SuggestedUsers = results;
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Kan gebruikers niet ophalen voor zoeksuggesties.");
        }
    }

    /// <summary>
    /// Task 3 & 5: Vriendschapsverzoek versturen via de API
    /// </summary>
    public async Task<IActionResult> OnPostSendRequestAsync(string targetUsername)
    {
        if (string.IsNullOrWhiteSpace(targetUsername))
        {
            TempData["ErrorMessage"] = "Voer een geldige gebruikersnaam in.";
            return RedirectToPage(new { activeTab = "add" });
        }

        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var payload = new { TargetUsername = targetUsername.Trim() };
            var response = await client.PostAsJsonAsync("api/friends/request", payload);

            var json = await response.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            var message = root.TryGetProperty("message", out var msgProp) ? msgProp.GetString() : "";

            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = message ?? $"Vriendschapsverzoek naar {targetUsername} is verzonden!";
            }
            else
            {
                TempData["ErrorMessage"] = message ?? "Kan het vriendschapsverzoek niet versturen.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Fout bij verzenden van verzoek: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = "add" });
    }

    /// <summary>
    /// Task 4 & 5: Ontvangen vriendschapsverzoek accepteren
    /// </summary>
    public async Task<IActionResult> OnPostAcceptAsync(int friendshipId)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.PostAsync($"api/friends/accept/{friendshipId}", null);
            var json = await response.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            var message = doc.RootElement.TryGetProperty("message", out var msgProp) ? msgProp.GetString() : "";

            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = message ?? "Vriendschapsverzoek geaccepteerd! De gebruiker staat nu in je vriendenlijst.";
            }
            else
            {
                TempData["ErrorMessage"] = message ?? "Kan het verzoek niet accepteren.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Fout bij accepteren: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = "all" });
    }

    /// <summary>
    /// Task 4: Ontvangen vriendschapsverzoek weigeren of verzonden verzoek annuleren
    /// </summary>
    public async Task<IActionResult> OnPostRejectAsync(int friendshipId)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.PostAsync($"api/friends/reject/{friendshipId}", null);
            var json = await response.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            var message = doc.RootElement.TryGetProperty("message", out var msgProp) ? msgProp.GetString() : "";

            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = message ?? "Vriendschapsverzoek is verwijderd/geweigerd.";
            }
            else
            {
                TempData["ErrorMessage"] = message ?? "Kan het verzoek niet weigeren.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Fout bij weigeren: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = "pending" });
    }

    /// <summary>
    /// Task 6: Vriend verwijderen uit vriendenlijst
    /// </summary>
    public async Task<IActionResult> OnPostRemoveAsync(int friendshipId)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.PostAsync($"api/friends/remove/{friendshipId}", null);
            var json = await response.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            var message = doc.RootElement.TryGetProperty("message", out var msgProp) ? msgProp.GetString() : "";

            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = message ?? "Vriend is succesvol verwijderd.";
            }
            else
            {
                TempData["ErrorMessage"] = message ?? "Kan vriend niet verwijderen.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Fout bij verwijderen: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = ActiveTab });
    }

    /// <summary>
    /// Task 7: Gebruiker blokkeren
    /// </summary>
    public async Task<IActionResult> OnPostBlockAsync(int friendshipId)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.PostAsync($"api/friends/block/{friendshipId}", null);
            var json = await response.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            var message = doc.RootElement.TryGetProperty("message", out var msgProp) ? msgProp.GetString() : "";

            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = message ?? "Gebruiker is succesvol geblokkeerd.";
            }
            else
            {
                TempData["ErrorMessage"] = message ?? "Kan gebruiker niet blokkeren.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Fout bij blokkeren: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = "blocked" });
    }

    /// <summary>
    /// Task 7: Blokkade opheffen (deblokkeren)
    /// </summary>
    public async Task<IActionResult> OnPostUnblockAsync(int friendshipId)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var response = await client.PostAsync($"api/friends/unblock/{friendshipId}", null);
            var json = await response.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            var message = doc.RootElement.TryGetProperty("message", out var msgProp) ? msgProp.GetString() : "";

            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = message ?? "Blokkade is succesvol opgeheven.";
            }
            else
            {
                TempData["ErrorMessage"] = message ?? "Kan blokkade niet opheffen.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Fout bij deblokkeren: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = "blocked" });
    }
}

public class FriendViewModel
{
    public int FriendshipId { get; set; }
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string FriendshipStatus { get; set; } = "Accepted"; // "Accepted", "Pending", "Blocked"
    public bool IsIncoming { get; set; }
    public string OnlineStatus { get; set; } = "Online"; // "Online", "Offline"
    public string Activity { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class UserSearchResultViewModel
{
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string RelationStatus { get; set; } = "None"; // "None", "Accepted", "PendingIncoming", "PendingOutgoing", "Blocked"
    public int FriendshipId { get; set; }
}
