using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace StudyCord.Frontend.Pages;

public class IndexModel : PageModel
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<IndexModel> _logger;

    public IndexModel(IHttpClientFactory httpClientFactory, ILogger<IndexModel> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public List<ChatFriendViewModel> ActiveChats { get; set; } = new();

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
                var list = JsonSerializer.Deserialize<List<ChatFriendViewModel>>(json, options);
                if (list != null)
                {
                    // Alleen geaccepteerde vrienden komen in de privéchat lijst
                    ActiveChats = list.Where(f => f.FriendshipStatus == "Accepted").ToList();
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Kan vrienden niet ophalen voor privéchat lijst.");
        }

        if (!ActiveChats.Any())
        {
            ActiveChats = new List<ChatFriendViewModel>
            {
                new() { UserId = 3, Username = "Noah", OnlineStatus = "Online", Activity = "Wiskunde B examenopgaven", LastMessage = "Hoi Fadi! Ben je al bezig met de voorbereiding voor Wiskunde B?", LastMessageTime = "09:18" },
                new() { UserId = 4, Username = "Leo", OnlineStatus = "Online", Activity = "Data structures & C#", LastMessage = "", LastMessageTime = "" },
                new() { UserId = 6, Username = "Lucas", OnlineStatus = "Online", Activity = "Algemene studieruimte", LastMessage = "", LastMessageTime = "" },
                new() { UserId = 9, Username = "Sanne", OnlineStatus = "Offline", Activity = "Engels examentraining", LastMessage = "", LastMessageTime = "" }
            };
        }
        else
        {
            // Voeg voor Noah de 1 natuurlijke voorbeeldchat snippet toe
            foreach (var chat in ActiveChats)
            {
                if (chat.Username.Equals("Noah", StringComparison.OrdinalIgnoreCase))
                {
                    chat.LastMessage = "Hoi Fadi! Ben je al bezig met de voorbereiding voor Wiskunde B?";
                    chat.LastMessageTime = "09:18";
                }
                else
                {
                    chat.LastMessage = "";
                    chat.LastMessageTime = "";
                }
            }
        }
    }
}

public class ChatFriendViewModel
{
    public int FriendshipId { get; set; }
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string FriendshipStatus { get; set; } = "Accepted";
    public string OnlineStatus { get; set; } = "Online";
    public string Activity { get; set; } = string.Empty;
    public string LastMessage { get; set; } = string.Empty;
    public string LastMessageTime { get; set; } = string.Empty;
}
