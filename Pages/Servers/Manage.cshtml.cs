using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace StudyCord.Frontend.Pages.Servers;

public class ManageModel : PageModel
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<ManageModel> _logger;

    public ManageModel(IHttpClientFactory httpClientFactory, ILogger<ManageModel> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public int ServerId { get; private set; }
    public string ServerName { get; private set; } = string.Empty;
    public string CurrentUserRole { get; private set; } = string.Empty;
    public bool CanRemoveMembers { get; private set; }
    public bool CanAssignAdmin { get; private set; }
    public List<ServerMemberViewModel> Members { get; private set; } = new();
    public string? ErrorMessage { get; private set; }

    public async Task<IActionResult> OnGetAsync(int serverId)
    {
        ServerId = serverId;
        var client = _httpClientFactory.CreateClient("StudyCordApi");
        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };

        try
        {
            var serverResponse = await client.GetAsync($"api/servers/{serverId}");
            if (!serverResponse.IsSuccessStatusCode)
            {
                return serverResponse.StatusCode == System.Net.HttpStatusCode.NotFound
                    ? NotFound()
                    : RedirectToPage("/Index");
            }

            var serverJson = await serverResponse.Content.ReadAsStringAsync();
            var server = JsonSerializer.Deserialize<ServerInfoViewModel>(serverJson, options);
            ServerName = server?.Name ?? "Server";

            var membersResponse = await client.GetAsync($"api/servers/{serverId}/members");
            if (!membersResponse.IsSuccessStatusCode)
            {
                ErrorMessage = "De serverleden konden niet worden opgehaald.";
                return Page();
            }

            var membersJson = await membersResponse.Content.ReadAsStringAsync();
            var result = JsonSerializer.Deserialize<ServerMembersResponse>(membersJson, options);
            if (result != null)
            {
                CurrentUserRole = result.CurrentUserRole;
                CanRemoveMembers = result.CanRemoveMembers;
                CanAssignAdmin = result.CanAssignAdmin;
                Members = result.Members;
            }

            return Page();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij het ophalen van leden voor server {ServerId}.", serverId);
            ErrorMessage = "Er kon geen verbinding worden gemaakt met de backend.";
            return Page();
        }
    }

    public async Task<IActionResult> OnPostDeleteServerAsync(int serverId)
    {
        var client = _httpClientFactory.CreateClient("StudyCordApi");
        try
        {
            var response = await client.DeleteAsync($"api/servers/{serverId}");
            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = "De Studyroom is verwijderd.";
                return RedirectToPage("/Index");
            }

            TempData["ErrorMessage"] = response.StatusCode == System.Net.HttpStatusCode.Forbidden
                ? "Alleen de eigenaar kan deze Studyroom verwijderen."
                : "De Studyroom kon niet worden verwijderd.";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij het verwijderen van Studyroom {ServerId}.", serverId);
            TempData["ErrorMessage"] = "Er kon geen verbinding worden gemaakt met de backend.";
        }

        return RedirectToPage(new { serverId });
    }

    public async Task<IActionResult> OnPostRemoveMemberAsync(int serverId, int userId)
    {
        var client = _httpClientFactory.CreateClient("StudyCordApi");
        try
        {
            var response = await client.DeleteAsync($"api/servers/{serverId}/members/{userId}");
            TempData[response.IsSuccessStatusCode ? "SuccessMessage" : "ErrorMessage"] = response.IsSuccessStatusCode
                ? "Het lid is uit de server verwijderd."
                : "Het lid kon niet worden verwijderd. Controleer je rechten.";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij het verwijderen van gebruiker {UserId} uit server {ServerId}.", userId, serverId);
            TempData["ErrorMessage"] = "Er kon geen verbinding worden gemaakt met de backend.";
        }

        return RedirectToPage(new { serverId });
    }

    public async Task<IActionResult> OnPostUpdateRoleAsync(int serverId, int userId, string role)
    {
        var client = _httpClientFactory.CreateClient("StudyCordApi");
        try
        {
            var response = await client.PutAsJsonAsync(
                $"api/servers/{serverId}/members/{userId}/role",
                new { Role = role });

            TempData[response.IsSuccessStatusCode ? "SuccessMessage" : "ErrorMessage"] = response.IsSuccessStatusCode
                ? (role == "Admin" ? "De gebruiker is beheerder gemaakt." : "De beheerdersrol is ingetrokken.")
                : "De rol kon niet worden aangepast. Alleen de servereigenaar mag beheerders aanwijzen.";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fout bij het wijzigen van de rol van gebruiker {UserId} in server {ServerId}.", userId, serverId);
            TempData["ErrorMessage"] = "Er kon geen verbinding worden gemaakt met de backend.";
        }

        return RedirectToPage(new { serverId });
    }

    public class ServerInfoViewModel
    {
        public string Name { get; set; } = string.Empty;
    }

    public class ServerMembersResponse
    {
        public string CurrentUserRole { get; set; } = string.Empty;
        public bool CanRemoveMembers { get; set; }
        public bool CanAssignAdmin { get; set; }
        public List<ServerMemberViewModel> Members { get; set; } = new();
    }

    public class ServerMemberViewModel
    {
        public int UserId { get; set; }
        public string Username { get; set; } = string.Empty;
        public string Role { get; set; } = "Member";
        public DateTime JoinedAt { get; set; }
    }
}
