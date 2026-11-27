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

    // Search results for the "+ Add Friend" tab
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
            _logger.LogWarning(ex, "Could not retrieve friends from the API.");
        }

        // Calculate counters
        OnlineCount = AllFriends.Count(f => f.FriendshipStatus == "Accepted" && f.OnlineStatus == "Online");
        AcceptedCount = AllFriends.Count(f => f.FriendshipStatus == "Accepted");
        PendingCount = AllFriends.Count(f => f.FriendshipStatus == "Pending");
        BlockedCount = AllFriends.Count(f => f.FriendshipStatus == "Blocked");

        // Filter by active tab
        var query = ActiveTab.ToLower() switch
        {
            "online" => AllFriends.Where(f => f.FriendshipStatus == "Accepted" && f.OnlineStatus == "Online"),
            "pending" => AllFriends.Where(f => f.FriendshipStatus == "Pending"),
            "blocked" => AllFriends.Where(f => f.FriendshipStatus == "Blocked"),
            "add" => Enumerable.Empty<FriendViewModel>(),
            _ => AllFriends.Where(f => f.FriendshipStatus == "Accepted")
        };

        // Filter by search term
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
            // Fetch search results for available classmates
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
            _logger.LogWarning(ex, "Could not retrieve users for search suggestions.");
        }
    }

    /// <summary>
    /// Send a friend request via the API
    /// </summary>
    public async Task<IActionResult> OnPostSendRequestAsync(string targetUsername)
    {
        if (string.IsNullOrWhiteSpace(targetUsername))
        {
            TempData["ErrorMessage"] = "Please enter a valid username.";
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
                TempData["SuccessMessage"] = !string.IsNullOrEmpty(message) ? message : $"Friend request sent to {targetUsername}!";
            }
            else
            {
                TempData["ErrorMessage"] = !string.IsNullOrEmpty(message) ? message : "Unable to send friend request.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Error sending request: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = "add" });
    }

    /// <summary>
    /// Accept an incoming friend request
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
                TempData["SuccessMessage"] = !string.IsNullOrEmpty(message) ? message : "Friend request accepted! The user is now in your friends list.";
            }
            else
            {
                TempData["ErrorMessage"] = !string.IsNullOrEmpty(message) ? message : "Unable to accept request.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Error accepting request: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = "all" });
    }

    /// <summary>
    /// Decline an incoming friend request or cancel an outgoing request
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
                TempData["SuccessMessage"] = !string.IsNullOrEmpty(message) ? message : "Friend request was removed/declined.";
            }
            else
            {
                TempData["ErrorMessage"] = !string.IsNullOrEmpty(message) ? message : "Unable to decline request.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Error declining request: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = "pending" });
    }

    /// <summary>
    /// Remove a friend from the friends list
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
                TempData["SuccessMessage"] = !string.IsNullOrEmpty(message) ? message : "Friend has been removed.";
            }
            else
            {
                TempData["ErrorMessage"] = !string.IsNullOrEmpty(message) ? message : "Unable to remove friend.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Error removing friend: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = ActiveTab });
    }

    /// <summary>
    /// Block a user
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
                TempData["SuccessMessage"] = !string.IsNullOrEmpty(message) ? message : "User has been blocked.";
            }
            else
            {
                TempData["ErrorMessage"] = !string.IsNullOrEmpty(message) ? message : "Unable to block user.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Error blocking user: {ex.Message}";
        }

        return RedirectToPage(new { activeTab = "blocked" });
    }

    /// <summary>
    /// Unblock a user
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
                TempData["SuccessMessage"] = !string.IsNullOrEmpty(message) ? message : "User has been unblocked.";
            }
            else
            {
                TempData["ErrorMessage"] = !string.IsNullOrEmpty(message) ? message : "Unable to unblock user.";
            }
        }
        catch (Exception ex)
        {
            TempData["ErrorMessage"] = $"Error unblocking user: {ex.Message}";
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
