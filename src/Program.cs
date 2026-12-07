using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc.Authorization;
using Microsoft.Identity.Web;
using Microsoft.Identity.Web.UI;

namespace WoodgroveHelpdesk {
    public class Program {
        public static void Main( string[] args ) {
            var builder = WebApplication.CreateBuilder( args );

            // Add services to the container.
            builder.Services.AddControllersWithViews();
            builder.Services.AddRazorPages();
            builder.Services.AddHttpClient();
            builder.Services.AddSession( options => {
                options.IdleTimeout = TimeSpan.FromMinutes( 1 );//You can set Time   
                options.Cookie.IsEssential = true;
                options.Cookie.HttpOnly = true;
            } );

            var app = builder.Build();

            app.UseForwardedHeaders( new ForwardedHeadersOptions {
                ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedHost
            } );

            // Configure the HTTP request pipeline.
            if (!app.Environment.IsDevelopment()) {
                app.UseExceptionHandler( "/Home/Error" );
                // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
                app.UseHsts();
            }
            app.UseHttpsRedirection();
            app.UseStaticFiles();

            // iMDx: only signed-in staff (App Service Authentication with Microsoft Entra) can use the verification page.
            // The caller link (/r/...) and the Verified ID callback stay open; App Service strips spoofed X-MS-* headers.
            if (app.Configuration.GetValue( "AppSettings:RequireSignIn", true )) {
                app.Use( async ( context, next ) => {
                    var path = context.Request.Path.Value ?? "/";
                    bool isPublic = path.StartsWith( "/r/", StringComparison.OrdinalIgnoreCase )
                                 || path.Equals( "/api/verifier/presentationcallback", StringComparison.OrdinalIgnoreCase )
                                 || path.StartsWith( "/Home/Error", StringComparison.OrdinalIgnoreCase );
                    bool signedIn = !string.IsNullOrEmpty( context.Request.Headers["X-MS-CLIENT-PRINCIPAL-NAME"] );
                    if (!isPublic && !signedIn) {
                        if (path.StartsWith( "/api/", StringComparison.OrdinalIgnoreCase )) {
                            context.Response.StatusCode = 401;
                            return;
                        }
                        context.Response.Redirect( "/.auth/login/aad?post_login_redirect_uri=" + Uri.EscapeDataString( path ) );
                        return;
                    }
                    await next();
                } );
            }

            app.UseRouting();
            app.UseSession();

            app.MapControllerRoute( name: "default", pattern: "{controller=Home}/{action=Index}/{id?}" );
            app.MapRazorPages();

            // generate an api-key on startup that we can use to validate callbacks
            System.Environment.SetEnvironmentVariable( "API-KEY", Guid.NewGuid().ToString() );

            app.Run();
        }
    }
}