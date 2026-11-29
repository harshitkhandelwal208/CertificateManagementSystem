using PdfSharp.Drawing;

namespace CertificateEngine.Certificates;

public enum NameAlignment
{
    Left,
    Center,
    Right,
}

/// <summary>Thrown when a recipient name cannot be placed without overlapping template content.</summary>
public sealed class NameFitException : InvalidOperationException
{
    public NameFitException(string message) : base(message) { }
}

/// <param name="Text">Recipient name to place.</param>
/// <param name="AnchorX">Horizontal anchor in points, measured from the left page edge.</param>
/// <param name="AnchorY">Vertical centre of the text line in points, measured from the top page edge.</param>
/// <param name="Bounds">Usable area in top-left coordinates. Only its horizontal extent is used.</param>
/// <param name="Obstacles">Rectangles (top-left coordinates) the name must stay clear of.</param>
/// <param name="MaxLineHeight">Largest line height the name box may take, for designs with a fixed name slot.</param>
public sealed record NameFitRequest(
    string Text,
    string FontFamily,
    bool Bold,
    double MaxFontSize,
    double MinFontSize,
    double AnchorX,
    double AnchorY,
    NameAlignment Alignment,
    XRect Bounds,
    IReadOnlyList<XRect> Obstacles,
    double MaxLineHeight = double.PositiveInfinity);

public sealed record NameFit(XFont Font, XRect Box, XStringFormat Format, double FontSize);

/// <summary>
/// Chooses the largest font size at which a name fits in the free horizontal space around its anchor
/// without touching any obstacle. Text is shrunk in steps; the anchor point never moves.
/// </summary>
public static class NameFitter
{
    /// <summary>Approximate ratio of line height to font size. PdfSharp does not expose line metrics without a graphics context.</summary>
    public const double LineHeightFactor = 1.2;

    /// <summary>Minimum gap kept between the name and any obstacle, in points.</summary>
    public const double Clearance = 4;

    private const double StepPt = 0.5;

    public static NameFit Fit(NameFitRequest request, Func<string, XFont, double> measureWidth)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(measureWidth);
        if (string.IsNullOrWhiteSpace(request.Text)) throw new ArgumentException("Name text is required.", nameof(request));
        if (request.MinFontSize <= 0 || request.MaxFontSize < request.MinFontSize)
            throw new ArgumentException("Font size range is invalid.", nameof(request));

        var bold = request.Bold ? XFontStyleEx.Bold : XFontStyleEx.Regular;
        for (var size = request.MaxFontSize; size >= request.MinFontSize - 1e-9; size -= StepPt)
        {
            var lineHeight = size * LineHeightFactor;
            if (lineHeight > request.MaxLineHeight) continue;

            var top = request.AnchorY - lineHeight / 2;
            var bottom = request.AnchorY + lineHeight / 2;
            var span = FreeSpan(request, top, bottom);
            if (span is null) continue;

            var (left, right) = span.Value;
            var font = new XFont(request.FontFamily, size, bold);
            var textWidth = measureWidth(request.Text, font);
            var available = request.Alignment switch
            {
                NameAlignment.Left => right - request.AnchorX,
                NameAlignment.Right => request.AnchorX - left,
                _ => 2 * Math.Min(request.AnchorX - left, right - request.AnchorX),
            };
            if (textWidth > available) continue;

            return request.Alignment switch
            {
                NameAlignment.Left => new NameFit(font, new XRect(request.AnchorX, top, available, lineHeight), XStringFormats.CenterLeft, size),
                NameAlignment.Right => new NameFit(font, new XRect(left, top, available, lineHeight), XStringFormats.CenterRight, size),
                _ => new NameFit(font, new XRect(request.AnchorX - available / 2, top, available, lineHeight), XStringFormats.Center, size),
            };
        }

        throw new NameFitException(
            $"The name \"{request.Text}\" does not fit in the free space at the anchor position even at {request.MinFontSize:0.#} pt. " +
            "Move the name to a clearer area of the template or shorten it.");
    }

    /// <summary>
    /// Horizontal span (left, right) that a line in [top, bottom] may use around the anchor.
    /// Returns null when an obstacle sits on the anchor point or the anchor lies outside the bounds.
    /// </summary>
    private static (double Left, double Right)? FreeSpan(NameFitRequest request, double top, double bottom)
    {
        var anchor = request.AnchorX;
        var left = request.Bounds.Left;
        var right = request.Bounds.Right;
        if (anchor < left || anchor > right) return null;

        foreach (var obstacle in request.Obstacles)
        {
            if (obstacle.Bottom + Clearance <= top || obstacle.Top - Clearance >= bottom) continue;

            if (obstacle.Right <= anchor) left = Math.Max(left, obstacle.Right + Clearance);
            else if (obstacle.Left >= anchor) right = Math.Min(right, obstacle.Left - Clearance);
            else return null;
        }

        return (left, right);
    }
}
