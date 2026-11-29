using CertificateEngine.Certificates;
using PdfSharp.Drawing;
using PdfSharp.Fonts;
using Xunit;

namespace CertificateEngine.Tests;

public sealed class NameFitterTests
{
    private static readonly object FontResolverLock = new();

    public NameFitterTests()
    {
        // XFont needs a font resolver before it can be created, as it is in CertificateArtifactService.
        lock (FontResolverLock)
        {
            GlobalFontSettings.FontResolver ??= new EmbeddedFontResolver();
        }
    }

    // Deterministic metrics: every glyph is 0.6 em wide, so widths are predictable without a font resolver.
    private static readonly Func<string, XFont, double> Measure = (text, font) => text.Length * font.Size * 0.6;

    private const double PageWidth = 842;
    private const double PageHeight = 595;

    private static XRect Page => new(24, 24, PageWidth - 48, PageHeight - 48);

    private static NameFitRequest Request(
        string text,
        double anchorX,
        double anchorY,
        NameAlignment alignment,
        double maxFont = 30,
        double minFont = 10,
        IReadOnlyList<XRect>? obstacles = null,
        double maxLineHeight = double.PositiveInfinity) =>
        new(text, "Noto Sans", true, maxFont, minFont, anchorX, anchorY, alignment, Page, obstacles ?? Array.Empty<XRect>(), maxLineHeight);

    [Fact]
    public void KeepsTheRequestedSizeWhenTheNameFitsEasily()
    {
        var fit = NameFitter.Fit(Request("Ana", PageWidth / 2, 300, NameAlignment.Center), Measure);

        Assert.Equal(30, fit.FontSize);
    }

    [Fact]
    public void ShrinksALongNameUntilItFitsTheCentredSpace()
    {
        // 30 glyphs at 30pt are 540pt wide. At anchor x=150 the centred space is 2 * (150 - 24) = 252pt,
        // so the font must shrink to about 252 / (30 * 0.6) = 14pt.
        var anchor = 150.0;
        var text = new string('W', 30);

        var fit = NameFitter.Fit(Request(text, anchor, 300, NameAlignment.Center), Measure);

        Assert.InRange(fit.FontSize, 13.5, 14.5);
        Assert.True(Measure(text, fit.Font) <= fit.Box.Width + 1e-6, "Text must fit inside the box it is drawn in.");
        Assert.True(fit.Box.Left >= Page.Left - 1e-6, "Box must stay inside the page margin.");
    }

    [Fact]
    public void NeverPlacesTheNameOverAnObstacle()
    {
        // Template text sits to the right of the anchor, between x=400 and x=600, on the name's line.
        var obstacle = new XRect(400, 290, 200, 20);
        var anchor = 300.0;

        var fit = NameFitter.Fit(Request("A Long Recipient Name", anchor, 300, NameAlignment.Center, obstacles: new[] { obstacle }), Measure);

        var clearanceRight = obstacle.Left - NameFitter.Clearance;
        Assert.True(fit.Box.Right <= clearanceRight + 1e-6, $"Name box right edge {fit.Box.Right} must stay left of {clearanceRight}.");
        Assert.True(fit.FontSize < 30, "The obstacle should force the font to shrink.");
    }

    [Fact]
    public void LeftAlignedNameStartsAtTheAnchorAndStopsBeforeAnObstacle()
    {
        var obstacle = new XRect(500, 290, 100, 20);

        var fit = NameFitter.Fit(Request("Recipient Name", 100, 300, NameAlignment.Left, obstacles: new[] { obstacle }), Measure);

        Assert.Equal(100, fit.Box.Left, 3);
        Assert.True(fit.Box.Right <= obstacle.Left - NameFitter.Clearance + 1e-6);
    }

    [Fact]
    public void RightAlignedNameEndsAtTheAnchorAndStaysClearOfObstacleOnTheLeft()
    {
        var obstacle = new XRect(60, 290, 100, 20);

        var fit = NameFitter.Fit(Request("Recipient Name", 500, 300, NameAlignment.Right, obstacles: new[] { obstacle }), Measure);

        Assert.Equal(500, fit.Box.Right, 3);
        Assert.True(fit.Box.Left >= obstacle.Right + NameFitter.Clearance - 1e-6);
    }

    [Fact]
    public void IgnoresObstaclesThatDoNotShareTheNameLine()
    {
        // The obstacle is far above the name's line, so it must not shrink the font.
        var obstacle = new XRect(0, 40, PageWidth, 30);

        var fit = NameFitter.Fit(Request("Ana", PageWidth / 2, 300, NameAlignment.Center, obstacles: new[] { obstacle }), Measure);

        Assert.Equal(30, fit.FontSize);
    }

    [Fact]
    public void ThrowsInsteadOfOverlappingWhenTheAnchorSitsOnAnObstacle()
    {
        var obstacle = new XRect(250, 280, 100, 40);

        var ex = Assert.Throws<NameFitException>(() =>
            NameFitter.Fit(Request("Ana", 300, 300, NameAlignment.Center, obstacles: new[] { obstacle }), Measure));

        Assert.Contains("does not fit", ex.Message);
    }

    [Fact]
    public void ThrowsWhenEvenTheMinimumSizeDoesNotFit()
    {
        // At 10pt, 200 glyphs are 1200pt wide. The centred space at the page centre is only 2 * 397 = 794pt.
        var text = new string('M', 200);

        Assert.Throws<NameFitException>(() => NameFitter.Fit(Request(text, PageWidth / 2, 300, NameAlignment.Center, minFont: 10), Measure));
    }

    [Fact]
    public void RespectsTheMaximumLineHeightForFixedSlots()
    {
        // A 42pt slot allows at most 42 / 1.2 = 35pt, so a 30pt request is the limit here and a 60pt request is capped.
        var fit = NameFitter.Fit(Request("Ana", PageWidth / 2, 236, NameAlignment.Center, maxFont: 60, maxLineHeight: 42), Measure);

        Assert.True(fit.Box.Height <= 42 + 1e-6);
        Assert.True(fit.FontSize <= 35 + 1e-6);
    }

    [Fact]
    public void RejectsAnAnchorOutsideTheBounds()
    {
        Assert.Throws<NameFitException>(() => NameFitter.Fit(Request("Ana", -50, 300, NameAlignment.Left), Measure));
    }

    [Fact]
    public void RejectsAnEmptyName()
    {
        Assert.Throws<ArgumentException>(() => NameFitter.Fit(Request("   ", 100, 300, NameAlignment.Left), Measure));
    }
}
