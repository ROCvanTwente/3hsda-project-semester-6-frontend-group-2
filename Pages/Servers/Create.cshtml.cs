using System.ComponentModel.DataAnnotations;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace StudyCord.Frontend.Pages.Servers;

public class CreateModel : PageModel
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<CreateModel> _logger;

    public CreateModel(IHttpClientFactory httpClientFactory, ILogger<CreateModel> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    [BindProperty]
    public CreateServerInputModel Input { get; set; } = new();

    public string? ErrorMessage { get; set; }

    public void OnGet()
    {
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
            var jsonContent = new StringContent(
                JsonSerializer.Serialize(new
                {
                    Name = Input.Name,
                    Description = Input.Description
                }),
                Encoding.UTF8,
                "application/json");

            var response = await client.PostAsync("api/servers", jsonContent);

            if (response.IsSuccessStatusCode)
            {
                TempData["SuccessMessage"] = $"Server '{Input.Name}' is succesvol aangemaakt!";
                return RedirectToPage("/Index", new { serverName = Input.Name });
            }
            else
            {
                var errorText = await response.Content.ReadAsStringAsync();
                _logger.LogWarning("API response error: {Error}", errorText);
                ModelState.AddModelError(string.Empty, "Er is een fout opgetreden bij de API tijdens het aanmaken van de server.");
                return Page();
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "Backend API offline of niet bereikbaar tijdens het aanmaken van server {ServerName}.",
                Input.Name
            );

            ModelState.AddModelError(
                string.Empty,
                "De server kon niet worden aangemaakt omdat de backend niet bereikbaar is. Probeer het later opnieuw."
            );

            return Page();
        }
    }

    public class CreateServerInputModel
    {
        [Required(ErrorMessage = "Servernaam is een verplicht veld.")]
        [StringLength(100, MinimumLength = 3, ErrorMessage = "De servernaam moet tussen de 3 en 100 tekens zijn.")]
        [RegularExpression(@"^[a-zA-Z0-9\s\-_]+$", ErrorMessage = "De servernaam mag alleen letters, cijfers, spaties en koppeltekens bevatten.")]
        [Display(Name = "Servernaam")]
        public string Name { get; set; } = string.Empty;

        [MaxLength(255, ErrorMessage = "De omschrijving mag niet langer zijn dan 255 tekens.")]
        [Display(Name = "Omschrijving (optioneel)")]
        public string? Description { get; set; }
    }
}
