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
    public List<string> BlockedUsernames { get; set; } = new();
    public List<ChatChannelViewModel> Channels { get; set; } = new();
    public List<ChatMessageViewModel> Messages { get; set; } = new();
    public int? SelectedChannelId { get; set; }
    public int CurrentUserId { get; set; }
    public bool CanModerateChannel { get; set; }
    public int? SelectedServerId { get; set; }
    public bool CanManageServerMembers { get; set; }

    public async Task OnGetAsync(string? serverName, int? channelId)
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
                    BlockedUsernames = list
                        .Where(f => f.FriendshipStatus == "Blocked")
                        .Select(f => f.Username)
                        .ToList();
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Kan vrienden niet ophalen voor privéchat lijst.");
        }

        try
        {
            var client = _httpClientFactory.CreateClient("StudyCordApi");
            var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };

            var serversResponse = await client.GetAsync("api/servers");
            if (serversResponse.IsSuccessStatusCode)
            {
                var serversJson = await serversResponse.Content.ReadAsStringAsync();
                var servers = JsonSerializer.Deserialize<List<ServerSummaryViewModel>>(serversJson, options) ?? new();

                var selectedServer = !string.IsNullOrWhiteSpace(serverName)
                    ? servers.FirstOrDefault(server => server.Name.Equals(serverName, StringComparison.OrdinalIgnoreCase))
                    : null;

                if (selectedServer != null)
                {
                    SelectedServerId = selectedServer.Id;
                    CanManageServerMembers = selectedServer.CurrentUserRole.Equals("Owner", StringComparison.OrdinalIgnoreCase)
                        || selectedServer.CurrentUserRole.Equals("Admin", StringComparison.OrdinalIgnoreCase);
                    // Ook zonder bestaande channels bepalen we de rechten vanuit de serverrol.
                    CanModerateChannel = selectedServer.CurrentUserRole.Equals("Owner", StringComparison.OrdinalIgnoreCase)
                        || selectedServer.CurrentUserRole.Equals("Admin", StringComparison.OrdinalIgnoreCase)
                        || selectedServer.CurrentUserRole.Equals("Moderator", StringComparison.OrdinalIgnoreCase);
                }
            }

            var channelsResponse = await client.GetAsync("api/channels");
            if (channelsResponse.IsSuccessStatusCode)
            {
                var channelsJson = await channelsResponse.Content.ReadAsStringAsync();
                Channels = JsonSerializer.Deserialize<List<ChatChannelViewModel>>(channelsJson, options) ?? new();
            }

            if (!SelectedServerId.HasValue && channelId.HasValue)
            {
                var channelServer = Channels.FirstOrDefault(channel => channel.Id == channelId.Value);
                if (channelServer != null)
                {
                    SelectedServerId = channelServer.ServerId;
                    // CanModerateChannel wordt hieronder bepaald op basis van het geselecteerde kanaal.
                }
            }

            if (SelectedServerId.HasValue)
            {
                // Filter op het unieke server-ID, zodat een lege Studyroom nooit
                // channels van een andere Studyroom kan tonen (ook na een channel-link).
                Channels = Channels
                    .Where(channel => channel.ServerId == SelectedServerId.Value)
                    .ToList();
            }
            else if (!string.IsNullOrWhiteSpace(serverName))
            {
                Channels = Channels
                    .Where(channel => channel.ServerName.Equals(serverName, StringComparison.OrdinalIgnoreCase))
                    .ToList();
            }

            SelectedChannelId = channelId.HasValue && Channels.Any(channel => channel.Id == channelId.Value)
                ? channelId
                : Channels.FirstOrDefault()?.Id;

            var activeChannel = Channels.FirstOrDefault(channel => channel.Id == SelectedChannelId);
            if (activeChannel != null)
            {
                CurrentUserId = activeChannel.CurrentUserId;
                CanModerateChannel = activeChannel.CanModerate;
                CanManageServerMembers = activeChannel.CanModerate;
                SelectedServerId = activeChannel.ServerId;
            }

            if (SelectedChannelId.HasValue)
            {
                var messagesResponse = await client.GetAsync($"api/messages/channel/{SelectedChannelId.Value}");
                if (messagesResponse.IsSuccessStatusCode)
                {
                    var messagesJson = await messagesResponse.Content.ReadAsStringAsync();
                    Messages = JsonSerializer.Deserialize<List<ChatMessageViewModel>>(messagesJson, options) ?? new();
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Kan chatkanalen of berichten niet ophalen.");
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

public class ServerSummaryViewModel
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string CurrentUserRole { get; set; } = string.Empty;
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


public class ChatChannelViewModel
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = "Text";
    public int ServerId { get; set; }
    public string ServerName { get; set; } = string.Empty;
    public int CurrentUserId { get; set; }
    public bool CanModerate { get; set; }
}

public class ChatMessageViewModel
{
    public int Id { get; set; }
    public int ChannelId { get; set; }
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public DateTime SentAt { get; set; }
    public DateTime? EditedAt { get; set; }
    public bool IsOwnMessage { get; set; }
    public bool CanManage { get; set; }
}
