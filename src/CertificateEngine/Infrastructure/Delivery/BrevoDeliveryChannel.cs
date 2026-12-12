using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using CertificateEngine.Domain;
using Microsoft.Extensions.Configuration;
using MimeKit;

namespace CertificateEngine.Infrastructure.Delivery;

public sealed class BrevoDeliveryChannel(IHttpClientFactory clients, IConfiguration configuration) : IDeliveryChannel
{
    public DeliveryChannel Channel => DeliveryChannel.Email;

    public async Task<SendResult> SendAsync(DeliveryRequest request, CancellationToken cancellationToken)
    {
        var key = configuration["Brevo:ApiKey"];
        var from = configuration["Brevo:FromAddress"];
        var name = configuration["Brevo:FromName"] ?? "Certificates";
        if (string.IsNullOrWhiteSpace(key) || !MailboxAddress.TryParse(from, out var sender))
            return SendResult.PermanentFailure("Brevo API key and valid sender address must be configured.");
        if (!MailboxAddress.TryParse(request.Delivery.Destination, out var recipient))
            return SendResult.PermanentFailure("The recipient email address is invalid.");

        using var buffer = new MemoryStream();
        await request.Artifact.CopyToAsync(buffer, cancellationToken);
        if (buffer.Length == 0) return SendResult.PermanentFailure("The certificate PDF is empty.");
        var certificate = request.Certificate;
        var participant = WebUtility.HtmlEncode(certificate.ParticipantName);
        var eventName = WebUtility.HtmlEncode(certificate.EventName);
        var url = WebUtility.HtmlEncode(request.VerificationUri.AbsoluteUri);
        using var message = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
        message.Headers.Add("api-key", key);
        message.Content = JsonContent.Create(new {
            sender = new { email = sender.Address, name },
            to = new[] { new { email = recipient.Address } },
            subject = $"Your {certificate.EventName.Replace('\r', ' ').Replace('\n', ' ')} certificate",
            htmlContent = $"<p>Hello {participant},</p><p>Your certificate for {eventName} is attached.</p><p>Verify it at <a href=\"{url}\">{url}</a>.</p>",
            attachment = new[] { new { name = request.FileName, content = Convert.ToBase64String(buffer.ToArray()) } }
        });
        try
        {
            using var response = await clients.CreateClient("Brevo").SendAsync(message, cancellationToken);
            if (response.IsSuccessStatusCode)
            {
                using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
                if (document.RootElement.TryGetProperty("messageId", out var id) && !string.IsNullOrWhiteSpace(id.GetString()))
                    return SendResult.Sent(id.GetString()!);
                return SendResult.PermanentFailure("Brevo accepted the request without a message ID; check the provider before retrying.");
            }
            if ((int)response.StatusCode == 429)
                return new SendResult(false, null, "Brevo rate limit reached; retry scheduled.", true, true);
            return (int)response.StatusCode >= 500
                ? SendResult.TransientFailure($"Brevo temporarily rejected the email (HTTP {(int)response.StatusCode}).")
                : SendResult.PermanentFailure($"Brevo rejected the email (HTTP {(int)response.StatusCode}); check sender and account settings.");
        }
        catch (HttpRequestException)
        {
            return SendResult.TransientFailure("Brevo could not be reached.");
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return SendResult.TransientFailure("Brevo request timed out; verify provider activity before retrying.");
        }
    }
}
