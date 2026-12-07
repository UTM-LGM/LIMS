using LIMS.Domain.Organisation;

namespace LIMS.Domain.Tests;

public class ServiceUnitTests
{
    [Fact]
    public void Code_is_trimmed_and_upper_cased()
    {
        var unit = new ServiceUnit("  g-tacr ", "G-TACR");

        Assert.Equal("G-TACR", unit.Code);
        Assert.True(unit.IsActive);
    }

    [Theory]
    [InlineData("", "Name")]
    [InlineData("   ", "Name")]
    [InlineData("CODE", "")]
    public void Missing_code_or_name_is_rejected(string code, string name)
    {
        Assert.Throws<ArgumentException>(() => new ServiceUnit(code, name));
    }

    [Fact]
    public void Code_longer_than_limit_is_rejected()
    {
        var code = new string('X', ServiceUnit.CodeMaxLength + 1);

        Assert.Throws<ArgumentException>(() => new ServiceUnit(code, "Name"));
    }

    [Fact]
    public void Deactivate_and_activate_toggle_state()
    {
        var unit = new ServiceUnit("UKJK", "UKJK");

        unit.Deactivate();
        Assert.False(unit.IsActive);

        unit.Activate();
        Assert.True(unit.IsActive);
    }
}
