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
    public string ActiveTab { get; set; } = "all"; // "online", "all", "pending", "blocked"

    [BindProperty(SupportsGet = true)]
    public string? SearchQuery { get; set; }

    public async Task OnGetAsync()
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
                if (list != null && list.Any())
                {
                    AllFriends = list;
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Kan vrienden niet van API ophalen, val terug op demonstratie dataset.");
        }

        if (!AllFriends.Any())
        {
            AllFriends = GetFallbackFriends();
        }

        // Bereken tellers
        OnlineCount = AllFriends.Count(f => f.FriendshipStatus == "Accepted" && f.OnlineStatus == "Online");
        AcceptedCount = AllFriends.Count(f => f.FriendshipStatus == "Accepted");
        PendingCount = AllFriends.Count(f => f.FriendshipStatus == "Pending");
        BlockedCount = AllFriends.Count(f => f.FriendshipStatus == "Blocked");

        // Filter op geselecteerde tab
        var query = ActiveTab.ToLower() switch
        {
            "online" => AllFriends.Where(f => f.FriendshipStatus == "Accepted" && f.OnlineStatus == "Online"),
            "pending" => AllFriends.Where(f => f.FriendshipStatus == "Pending"),
            "blocked" => AllFriends.Where(f => f.FriendshipStatus == "Blocked"),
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

    public async Task<IActionResult> OnPostRemoveAsync(int friendshipId)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            await client.PostAsync($"api/friends/remove/{friendshipId}", null);
            TempData["SuccessMessage"] = "Vriend is succesvol verwijderd.";
        }
        catch
        {
            TempData["SuccessMessage"] = "Vriend verwijderd (lokaal gesimuleerd).";
        }
        return RedirectToPage(new { activeTab = ActiveTab });
    }

    public async Task<IActionResult> OnPostBlockAsync(int friendshipId)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            await client.PostAsync($"api/friends/block/{friendshipId}", null);
            TempData["SuccessMessage"] = "Gebruiker is succesvol geblokkeerd.";
        }
        catch
        {
            TempData["SuccessMessage"] = "Gebruiker geblokkeerd (lokaal gesimuleerd).";
        }
        return RedirectToPage(new { activeTab = ActiveTab });
    }

    private List<FriendViewModel> GetFallbackFriends()
    {
        return new List<FriendViewModel>
        {
            new() { FriendshipId = 1, Username = "Maya", Email = "maya@studycord.local", FriendshipStatus = "Accepted", OnlineStatus = "Online", Activity = "Calculus studeren" },
            new() { FriendshipId = 2, Username = "Noah", Email = "noah@studycord.local", FriendshipStatus = "Accepted", OnlineStatus = "Online", Activity = "Wiskunde B examenopgaven" },
            new() { FriendshipId = 3, Username = "Leo", Email = "leo@studycord.local", FriendshipStatus = "Accepted", OnlineStatus = "Online", Activity = "Data structures & C#" },
            new() { FriendshipId = 4, Username = "Sarah", Email = "sarah@studycord.local", FriendshipStatus = "Accepted", OnlineStatus = "Offline", Activity = "Biology samenvatting" },
            new() { FriendshipId = 5, Username = "Lucas", Email = "lucas@studycord.local", FriendshipStatus = "Pending", OnlineStatus = "Offline", Activity = "Vriendschapsverzoek ontvangen" },
            new() { FriendshipId = 6, Username = "Emma", Email = "emma@studycord.local", FriendshipStatus = "Blocked", OnlineStatus = "Offline", Activity = "Gebruiker geblokkeerd" }
        };
    }
}

public class FriendViewModel
{
    public int FriendshipId { get; set; }
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string FriendshipStatus { get; set; } = "Accepted"; // "Accepted", "Pending", "Blocked"
    public string OnlineStatus { get; set; } = "Online"; // "Online", "Offline"
    public string Activity { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
