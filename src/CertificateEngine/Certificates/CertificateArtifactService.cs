using System.Security.Cryptography;
using System.Security.Cryptography.Pkcs;
using System.Security.Cryptography.X509Certificates;
using CertificateEngine.Api;
using CertificateEngine.Configuration;
using CertificateEngine.Domain;
using CertificateEngine.Infrastructure.Persistence;
using Microsoft.Extensions.Options;
using PdfSharp.Drawing;
using PdfSharp.Fonts;
using PdfSharp.Pdf;
using PdfSharp.Pdf.IO;
using PdfTextDocument = UglyToad.PdfPig.PdfDocument;
using QRCoder;

namespace CertificateEngine.Certificates;

public sealed class CertificateArtifactService : IDisposable
{
    private static readonly object FontResolverLock = new();
    private readonly CertificateDatabase _database;
    private readonly PlatformOptions _platform;
    private readonly SigningOptions _signing;
    private readonly X509Certificate2? _signingCertificate;
    private readonly X509Certificate2? _trustedRoot;

    public CertificateArtifactService(CertificateDatabase database, IOptions<PlatformOptions> platform, IOptions<SigningOptions> signing)
    {
        _database = database;
        _platform = platform.Value;
        _signing = signing.Value;
        if (_signing.Enabled)
        {
            _signingCertificate = new X509Certificate2(ResolvePath(_signing.PfxPath), _signing.PfxPassword,
                X509KeyStorageFlags.EphemeralKeySet | X509KeyStorageFlags.Exportable);
            if (!_signingCertificate.HasPrivateKey)
                throw new InvalidOperationException("Signing:PfxPath does not contain a private key.");
            _trustedRoot = X509Certificate2.CreateFromPem(File.ReadAllText(ResolvePath(_signing.TrustedRootPath)));
            using var chain = new X509Chain();
            chain.ChainPolicy.TrustMode = X509ChainTrustMode.CustomRootTrust;
            chain.ChainPolicy.RevocationMode = X509RevocationMode.NoCheck;
            chain.ChainPolicy.CustomTrustStore.Add(_trustedRoot);
            if (!chain.Build(_signingCertificate))
                throw new InvalidOperationException("The signing certificate is expired or does not chain to the configured trusted root.");
        }
    }

    public Task<(string ArtifactPath, string Sha256, string SignerThumbprint)> CreateAsync(CertificateRecord certificate, CancellationToken cancellationToken)
        => CreateAsync(certificate, null, cancellationToken);

    public void ValidateTemplate(string templateId, TemplateLayoutDto? layout)
    {
        _database.RestoreTemplate(templateId);
        var templatePath = ResolveCustomTemplatePath(templateId);
        var savedLayout = layout is null && templatePath is not null ? ResolveCustomTemplateLayout(templateId) : null;
        var family = layout?.FontFamily ?? savedLayout?.FontFamily ?? "Noto Sans";
        var bold = string.Equals(layout?.FontWeight ?? savedLayout?.FontWeight ?? "bold", "bold", StringComparison.OrdinalIgnoreCase);
        var resolver = new EmbeddedFontResolver();
        var face = resolver.ResolveTypeface(family, bold, false)
            ?? throw new InvalidOperationException($"Font '{family}' is unavailable.");
        _ = resolver.GetFont(face.FaceName) ?? throw new InvalidOperationException($"Font '{family}' is unavailable.");
    }

    public async Task<(string ArtifactPath, string Sha256, string SignerThumbprint)> CreateAsync(CertificateRecord certificate, TemplateLayoutDto? explicitLayout, CancellationToken cancellationToken, string? nameColor = null)
    {
        ValidateTemplate(certificate.TemplateId, explicitLayout);
        var relative = Path.Combine("certificates", $"{certificate.PublicId}.pdf");
        var fullPath = Path.Combine(_database.DataDirectory, relative);
        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
        var bytes = Render(certificate, explicitLayout, nameColor);
        await File.WriteAllBytesAsync(fullPath, bytes, cancellationToken);
        await _database.StoreFileAsync(relative, bytes, cancellationToken);
        var hash = Convert.ToHexString(SHA256.HashData(bytes));
        var thumbprint = _signingCertificate?.Thumbprint ?? "UNSIGNED";
        if (_signingCertificate is not null)
        {
            var cms = new SignedCms(new ContentInfo(bytes), detached: true);
            var signer = new CmsSigner(SubjectIdentifierType.IssuerAndSerialNumber, _signingCertificate)
            {
                IncludeOption = X509IncludeOption.ExcludeRoot,
                DigestAlgorithm = new Oid("2.16.840.1.101.3.4.2.1")
            };
            cms.ComputeSignature(signer, silent: true);
            var signature = cms.Encode();
            await File.WriteAllBytesAsync(fullPath + ".p7s", signature, cancellationToken);
            await _database.StoreFileAsync(relative + ".p7s", signature, cancellationToken);
        }
        return (relative.Replace('\\', '/'), hash, thumbprint);
    }

    public async Task<bool> VerifyAsync(CertificateRecord certificate, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(certificate.ArtifactPath) || string.IsNullOrWhiteSpace(certificate.ArtifactSha256)) return false;
        var pdf = await _database.ReadFileAsync(certificate.ArtifactPath, cancellationToken);
        if (pdf is null) return false;
        if (!CryptographicOperations.FixedTimeEquals(Convert.FromHexString(certificate.ArtifactSha256), SHA256.HashData(pdf))) return false;
        if (_signingCertificate is null) return certificate.SignerThumbprint == "UNSIGNED";
        var signature = await _database.ReadFileAsync(certificate.ArtifactPath + ".p7s", cancellationToken);
        if (signature is null) return false;
        var cms = new SignedCms(new ContentInfo(pdf), detached: true);
        cms.Decode(signature);
        cms.CheckSignature(verifySignatureOnly: true);
        var signer = cms.SignerInfos.Count == 1 ? cms.SignerInfos[0].Certificate : null;
        if (signer is null || !string.Equals(signer.Thumbprint, _signingCertificate.Thumbprint, StringComparison.OrdinalIgnoreCase)) return false;
        using var chain = new X509Chain();
        chain.ChainPolicy.TrustMode = X509ChainTrustMode.CustomRootTrust;
        chain.ChainPolicy.CustomTrustStore.Add(_trustedRoot!);
        chain.ChainPolicy.ExtraStore.AddRange(cms.Certificates);
        chain.ChainPolicy.VerificationFlags = X509VerificationFlags.NoFlag;
        return chain.Build(signer);
    }

    private const string DefaultNameColor = "#483D8B";

    private byte[] Render(CertificateRecord certificate, TemplateLayoutDto? explicitLayout = null, string? nameColor = null)
    {
        EnsureFontResolver();
        var customTemplatePath = ResolveCustomTemplatePath(certificate.TemplateId);
        using var sourceDocument = customTemplatePath is null
            ? null
            : PdfReader.Open(customTemplatePath, PdfDocumentOpenMode.Import);
        var document = new PdfDocument();
        document.Info.Title = "Certificate of Completion";
        document.Info.Author = _platform.OrganizationName;
        var page = sourceDocument is null
            ? document.AddPage()
            : document.AddPage(sourceDocument.Pages[0]);
        if (sourceDocument is null) page.Orientation = PdfSharp.PageOrientation.Landscape;
        var gfx = XGraphics.FromPdfPage(page);
        var width = page.Width.Point; var height = page.Height.Point;
        if (customTemplatePath is null)
        {
            gfx.DrawRectangle(new XPen(XColor.FromArgb(25, 75, 130), 4), 18, 18, width - 36, height - 36);
            gfx.DrawString(_platform.OrganizationName, new XFont("Noto Sans", 26, XFontStyleEx.Bold), XBrushes.DarkSlateBlue, new XRect(45, 60, width - 90, 40), XStringFormats.TopCenter);
            gfx.DrawString("CERTIFICATE OF COMPLETION", new XFont("Noto Sans", 20, XFontStyleEx.Bold), XBrushes.Black, new XRect(45, 120, width - 90, 35), XStringFormats.TopCenter);
            gfx.DrawString("This is proudly presented to", new XFont("Noto Sans", 13), XBrushes.Black, new XRect(45, 180, width - 90, 25), XStringFormats.TopCenter);
            // The name slot is 42pt tall and spans the page minus 45pt margins; the font shrinks to fit it.
            var defaultName = NameFitter.Fit(
                new NameFitRequest(certificate.ParticipantName, "Noto Sans", Bold: true, MaxFontSize: 30, MinFontSize: 12,
                    AnchorX: width / 2, AnchorY: 236, NameAlignment.Center,
                    Bounds: new XRect(45, 0, width - 90, height), Obstacles: Array.Empty<XRect>(), MaxLineHeight: 42),
                MeasureWith(gfx));
            gfx.DrawString(certificate.ParticipantName, defaultName.Font, ParseHexColor(nameColor ?? DefaultNameColor), defaultName.Box, defaultName.Format);
            gfx.DrawString($"for successfully participating in {certificate.EventName}", new XFont("Noto Sans", 13), XBrushes.Black, new XRect(45, 280, width - 90, 25), XStringFormats.TopCenter);
            gfx.DrawString($"Certificate No. {certificate.CertificateNumber}    Issued {DateTimeOffset.UtcNow:yyyy-MM-dd}", new XFont("Noto Sans", 9), XBrushes.DimGray, new XRect(45, 350, width - 150, 18), XStringFormats.TopCenter);
        }
        else
        {
            CustomTemplateLayout? customLayout = null;
            if (explicitLayout is not null)
            {
                customLayout = new CustomTemplateLayout(
                    explicitLayout.XPercent,
                    explicitLayout.YPercent,
                    explicitLayout.FontSize,
                    explicitLayout.FontFamily ?? "Noto Sans",
                    explicitLayout.FontWeight ?? "bold",
                    explicitLayout.Color ?? "#000000",
                    explicitLayout.TextAlign ?? "center");
            }
            else
            {
                customLayout = ResolveCustomTemplateLayout(certificate.TemplateId);
            }
            if (customLayout is not null)
            {
                var alignment = string.Equals(customLayout.TextAlign, "left", StringComparison.OrdinalIgnoreCase) ? NameAlignment.Left
                    : string.Equals(customLayout.TextAlign, "right", StringComparison.OrdinalIgnoreCase) ? NameAlignment.Right
                    : NameAlignment.Center;
                var fit = NameFitter.Fit(
                    new NameFitRequest(certificate.ParticipantName, customLayout.FontFamily,
                        Bold: string.Equals(customLayout.FontWeight, "bold", StringComparison.OrdinalIgnoreCase),
                        MaxFontSize: Math.Clamp(customLayout.FontSize, 12, 80), MinFontSize: MinNameFontSize,
                        AnchorX: (customLayout.XPercent / 100.0) * width, AnchorY: (customLayout.YPercent / 100.0) * height,
                        alignment, PageBounds(width, height), TemplateObstacles(customTemplatePath, width, height, null)),
                    MeasureWith(gfx));
                gfx.DrawString(certificate.ParticipantName, fit.Font, ParseHexColor(customLayout.Color), fit.Box, fit.Format);
            }
            else
            {
                var namePlacement = FindNamePlaceholder(customTemplatePath, height);
                var obstacles = TemplateObstacles(customTemplatePath, width, height, namePlacement?.Bounds);
                var anchorX = namePlacement is null ? width / 2 : namePlacement.Bounds.Left + (namePlacement.Bounds.Width / 2);
                var anchorY = namePlacement is null ? height * 0.38 + 25 : namePlacement.Bounds.Top + (namePlacement.Bounds.Height / 2);
                if (namePlacement is not null)
                {
                    gfx.DrawRectangle(XBrushes.White, namePlacement.Bounds);
                }
                var fit = NameFitter.Fit(
                    new NameFitRequest(certificate.ParticipantName, "Noto Sans", Bold: true,
                        MaxFontSize: namePlacement?.FontSize ?? 26, MinFontSize: MinNameFontSize,
                        AnchorX: anchorX, AnchorY: anchorY, NameAlignment.Center, PageBounds(width, height), obstacles),
                    MeasureWith(gfx));
                gfx.DrawString(certificate.ParticipantName, fit.Font, XBrushes.Black, fit.Box, fit.Format);
            }
        }
        var verify = new Uri(new Uri(_platform.PublicBaseUrl.TrimEnd('/') + "/"), "verify/" + certificate.PublicId).ToString();
        using var generator = new QRCodeGenerator();
        using var qr = generator.CreateQrCode(verify, QRCodeGenerator.ECCLevel.Q);
        var qrSize = Math.Min(75d, height - 130d);
        var moduleSize = qrSize / qr.ModuleMatrix.Count;
        var qrLeft = width - 115d;
        var qrTop = height - 115d;
        gfx.DrawRectangle(XBrushes.White, qrLeft - 4, qrTop - 4, qrSize + 8, qrSize + 8);
        for (var row = 0; row < qr.ModuleMatrix.Count; row++)
        {
            for (var column = 0; column < qr.ModuleMatrix[row].Count; column++)
            {
                if (qr.ModuleMatrix[row][column])
                {
                    gfx.DrawRectangle(XBrushes.Black, qrLeft + (column * moduleSize), qrTop + (row * moduleSize), moduleSize, moduleSize);
                }
            }
        }
        gfx.DrawString("Scan to verify", new XFont("Noto Sans", 7), XBrushes.DimGray, new XRect(width - 125, height - 37, 95, 12), XStringFormats.TopCenter);
        if (sourceDocument is not null)
        {
            for (var i = 1; i < sourceDocument.PageCount; i++) document.AddPage(sourceDocument.Pages[i]);
        }
        using var stream = new MemoryStream(); document.Save(stream, false); return stream.ToArray();
    }

    private string? ResolveCustomTemplatePath(string templateId)
    {
        if (!templateId.StartsWith("custom-", StringComparison.OrdinalIgnoreCase)) return null;
        var safeId = new string(templateId.Select(character => char.IsLetterOrDigit(character) || character is '-' or '_' ? character : '-').ToArray());
        var path = Path.Combine(_database.DataDirectory, "templates", $"{safeId}.pdf");
        if (File.Exists(path)) return path;

        if (safeId.StartsWith("custom-event-", StringComparison.OrdinalIgnoreCase))
        {
            var stripped = "custom-" + safeId["custom-event-".Length..];
            var strippedPath = Path.Combine(_database.DataDirectory, "templates", $"{stripped}.pdf");
            if (File.Exists(strippedPath)) return strippedPath;
        }

        throw new FileNotFoundException("Custom PDF template was not found.", path);
    }

    private CustomTemplateLayout? ResolveCustomTemplateLayout(string templateId)
    {
        if (!templateId.StartsWith("custom-", StringComparison.OrdinalIgnoreCase)) return null;
        var safeId = new string(templateId.Select(character => char.IsLetterOrDigit(character) || character is '-' or '_' ? character : '-').ToArray());
        var path = Path.Combine(_database.DataDirectory, "templates", $"{safeId}.json");
        if (!File.Exists(path))
        {
            if (safeId.StartsWith("custom-event-", StringComparison.OrdinalIgnoreCase))
            {
                var stripped = "custom-" + safeId["custom-event-".Length..];
                var strippedPath = Path.Combine(_database.DataDirectory, "templates", $"{stripped}.json");
                if (File.Exists(strippedPath)) path = strippedPath;
            }
            if (!File.Exists(path))
            {
                return null;
            }
        }
        try
        {
            using var doc = System.Text.Json.JsonDocument.Parse(File.ReadAllText(path));
            var root = doc.RootElement;
            var x = root.TryGetProperty("xPercent", out var xProp) ? xProp.GetDouble() : 50;
            var y = root.TryGetProperty("yPercent", out var yProp) ? yProp.GetDouble() : 40;
            var size = root.TryGetProperty("fontSize", out var sProp) ? sProp.GetDouble() : 28;
            var font = root.TryGetProperty("fontFamily", out var fProp) ? fProp.GetString() ?? "Noto Sans" : "Noto Sans";
            var weight = root.TryGetProperty("fontWeight", out var wProp) ? wProp.GetString() ?? "bold" : "bold";
            var color = root.TryGetProperty("color", out var cProp) ? cProp.GetString() ?? "#000000" : "#000000";
            var align = root.TryGetProperty("textAlign", out var aProp) ? aProp.GetString() ?? "center" : "center";
            return new CustomTemplateLayout(x, y, size, font, weight, color, align);
        }
        catch
        {
            return null;
        }
    }

    private static XSolidBrush ParseHexColor(string hex)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(hex)) return new XSolidBrush(XColors.Black);
            if (hex.StartsWith('#')) hex = hex[1..];
            if (hex.Length == 6)
            {
                var r = byte.Parse(hex[..2], System.Globalization.NumberStyles.HexNumber, System.Globalization.CultureInfo.InvariantCulture);
                var g = byte.Parse(hex[2..4], System.Globalization.NumberStyles.HexNumber, System.Globalization.CultureInfo.InvariantCulture);
                var b = byte.Parse(hex[4..6], System.Globalization.NumberStyles.HexNumber, System.Globalization.CultureInfo.InvariantCulture);
                return new XSolidBrush(XColor.FromArgb(r, g, b));
            }
        }
        catch {}
        return new XSolidBrush(XColors.Black);
    }

    private sealed record CustomTemplateLayout(
        double XPercent,
        double YPercent,
        double FontSize,
        string FontFamily,
        string FontWeight,
        string Color,
        string TextAlign);

    /// <summary>Smallest font the recipient name may shrink to before issuance fails instead of overlapping.</summary>
    private const double MinNameFontSize = 10;

    /// <summary>Images covering at least this share of the page are treated as background, not content.</summary>
    private const double BackgroundImageAreaRatio = 0.5;

    private static XRect PageBounds(double width, double height) => new(24, 24, width - 48, height - 48);

    /// <summary>Area that the verification QR code and its caption occupy on every certificate.</summary>
    private static XRect QrZone(double width, double height) => new(width - 125, height - 125, 125, 125);

    private static Func<string, XFont, double> MeasureWith(XGraphics gfx) => (text, font) => gfx.MeasureString(text, font).Width;

    /// <summary>
    /// Collects the template's text words and images (as top-left rectangles) plus the QR zone, so the
    /// recipient name is never placed on top of them. <paramref name="exclude"/> removes a placeholder
    /// that is being replaced by the name.
    /// </summary>
    private static List<XRect> TemplateObstacles(string? templatePath, double width, double height, XRect? exclude)
    {
        var obstacles = new List<XRect> { QrZone(width, height) };
        if (templatePath is null) return obstacles;

        try
        {
            using var document = PdfTextDocument.Open(templatePath);
            var page = document.GetPage(1);
            foreach (var word in page.GetWords()) AddObstacle(word.BoundingBox);
            foreach (var image in page.GetImages())
            {
                // Full-page background art would block every position, so only images covering less than
                // half the page count as content. The preview applies the same rule.
                if (image.Bounds.Width * image.Bounds.Height >= BackgroundImageAreaRatio * width * height) continue;
                AddObstacle(image.Bounds);
            }
        }
        catch (Exception ex)
        {
            throw new InvalidOperationException($"Could not read the template content to keep the name clear of it: {ex.Message}", ex);
        }

        return obstacles;

        void AddObstacle(UglyToad.PdfPig.Core.PdfRectangle box)
        {
            var rect = new XRect(box.Left, height - box.Top, box.Width, box.Height);
            if (rect.Width <= 0 || rect.Height <= 0) return;
            if (exclude is { } placeholder && placeholder.Contains(new XPoint(rect.X + rect.Width / 2, rect.Y + rect.Height / 2))) return;
            obstacles.Add(rect);
        }
    }

    private static NamePlacement? FindNamePlaceholder(string templatePath, double pageHeight)
    {
        try
        {
            using var document = PdfTextDocument.Open(templatePath);
            var word = document.GetPage(1).GetWords().FirstOrDefault(candidate =>
            {
                var marker = new string(candidate.Text.Trim().Where(char.IsLetter).ToArray());
                return marker.Equals("XYZ", StringComparison.OrdinalIgnoreCase)
                    || marker.Equals("NAME", StringComparison.OrdinalIgnoreCase)
                    || marker.Equals("RECIPIENTNAME", StringComparison.OrdinalIgnoreCase)
                    || marker.Equals("PARTICIPANTNAME", StringComparison.OrdinalIgnoreCase)
                    || marker.Equals("YOURNAME", StringComparison.OrdinalIgnoreCase);
            });
            if (word is null) return null;

            var box = word.BoundingBox;
            var bounds = new XRect(
                box.Left - 8,
                pageHeight - box.Top - 8,
                Math.Max(box.Width + 16, 120),
                Math.Max(box.Height + 16, 34));
            return new NamePlacement(bounds, Math.Clamp(box.Height * 0.85, 18, 36));
        }
        catch (Exception)
        {
            return null;
        }
    }

    private sealed record NamePlacement(XRect Bounds, double FontSize);

    private string ResolveArtifactPath(string artifactPath) => Path.Combine(_database.DataDirectory, artifactPath.Replace('/', Path.DirectorySeparatorChar));
    private static void EnsureFontResolver()
    {
        lock (FontResolverLock)
        {
            GlobalFontSettings.FontResolver ??= new EmbeddedFontResolver();
        }
    }
    private static string ResolvePath(string path)
    {
        if (Path.IsPathRooted(path)) return path;

        var candidates = new[]
        {
            Path.GetFullPath(path),
            Path.GetFullPath(Path.Combine("..", "..", path)),
            Path.GetFullPath(Path.Combine("..", path)),
            Path.GetFullPath(path, AppContext.BaseDirectory),
        };

        foreach (var candidate in candidates)
        {
            if (File.Exists(candidate) || Directory.Exists(candidate))
                return candidate;
        }

        return candidates[0];
    }
    public void Dispose()
    {
        _signingCertificate?.Dispose();
        _trustedRoot?.Dispose();
    }
}
