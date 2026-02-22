using FluentAssertions;
using GitInsight.Infrastructure.Security;

namespace GitInsight.Infrastructure.Tests;

public sealed class WebhookSignatureValidatorTests
{
    [Fact]
    public void IsValid_InvalidSignature_ReturnsFalse()
    {
        var result = WebhookSignatureValidator.IsValid("{}", "secret", "sha256=abc");

        result.Should().BeFalse();
    }
}
