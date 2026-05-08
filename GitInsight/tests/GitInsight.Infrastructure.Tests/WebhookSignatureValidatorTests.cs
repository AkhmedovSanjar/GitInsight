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

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void IsValid_EmptySecret_ReturnsFalse(string secret)
    {
        var result = WebhookSignatureValidator.IsValid("{}", secret, "sha256=" + new string('0', 64));

        result.Should().BeFalse();
    }
}
