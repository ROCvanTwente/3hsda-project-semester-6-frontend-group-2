using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using StudyCord.Frontend.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHttpContextAccessor();
builder.Services.AddTransient<BackendAuthHandler>();

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.LoginPath = "/Account/Login";
        options.LogoutPath = "/Account/Logout";
        options.AccessDeniedPath = "/Account/AccessDenied";
        options.Cookie.Name = "StudyCord.Auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = true;
    });

builder.Services.AddAuthorization();

builder.Services.AddRazorPages(options =>
{
    options.Conventions.AuthorizeFolder("/");
    options.Conventions.AllowAnonymousToFolder("/Account");
    options.Conventions.AllowAnonymousToPage("/Error");
});

builder.Services.AddHttpClient("StudyCordApi", client =>
{
    var apiUrl = builder.Configuration["ApiUrl"] ?? "http://localhost:5065/";
    client.BaseAddress = new Uri(apiUrl);
}).AddHttpMessageHandler<BackendAuthHandler>();

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

// Same-origin endpoints for authenticated browser scripts
app.MapGet("/account/token", async (HttpContext context) =>
{
    var token = await context.GetTokenAsync("access_token");
    if (string.IsNullOrWhiteSpace(token))
    {
        return Results.Unauthorized();
    }

    context.Response.Headers.CacheControl = "no-store";
    return Results.Ok(new { token });
}).RequireAuthorization();

app.MapGet("/account/profile-summary", async (HttpContext context, IHttpClientFactory httpClientFactory) =>
{
    var client = httpClientFactory.CreateClient("StudyCordApi");
    var response = await client.GetAsync("api/profile");
    if (!response.IsSuccessStatusCode)
    {
        return Results.StatusCode((int)response.StatusCode);
    }

    var json = await response.Content.ReadAsStringAsync();
    context.Response.Headers.CacheControl = "no-store";
    return Results.Content(json, "application/json");
}).RequireAuthorization();

app.MapGet("/account/friends-search", async (string? query, HttpContext context, IHttpClientFactory httpClientFactory) =>
{
    var client = httpClientFactory.CreateClient("StudyCordApi");
    var response = await client.GetAsync($"api/friends/search?query={Uri.EscapeDataString(query ?? string.Empty)}");
    if (!response.IsSuccessStatusCode)
    {
        return Results.StatusCode((int)response.StatusCode);
    }

    var json = await response.Content.ReadAsStringAsync();
    context.Response.Headers.CacheControl = "no-store";
    return Results.Content(json, "application/json");
}).RequireAuthorization();

app.MapRazorPages();

app.Run();
