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
                TempData["SuccessMessage"] = $"Study room '{Input.Name}' created successfully!";
                return RedirectToPage("/Index", new { serverName = Input.Name });
            }
            else
            {
                var errorText = await response.Content.ReadAsStringAsync();
                _logger.LogWarning("API response error: {Error}", errorText);
                ModelState.AddModelError(string.Empty, "An error occurred while creating the study room.");
                return Page();
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "Backend API offline or unreachable while creating study room {ServerName}.",
                Input.Name
            );

            ModelState.AddModelError(
                string.Empty,
                "Could not create the study room because the backend is currently unavailable. Please try again later."
            );

            return Page();
        }
    }

    public class CreateServerInputModel
    {
        [Required(ErrorMessage = "Study room name is required.")]
        [StringLength(100, MinimumLength = 3, ErrorMessage = "Study room name must be between 3 and 100 characters.")]
        [RegularExpression(@"^[a-zA-Z0-9\s\-_]+$", ErrorMessage = "Study room name can only contain letters, numbers, spaces, hyphens, and underscores.")]
        [Display(Name = "Study Room Name")]
        public string Name { get; set; } = string.Empty;

        [MaxLength(255, ErrorMessage = "Description cannot exceed 255 characters.")]
        [Display(Name = "Description (optional)")]
        public string? Description { get; set; }
    }
}
