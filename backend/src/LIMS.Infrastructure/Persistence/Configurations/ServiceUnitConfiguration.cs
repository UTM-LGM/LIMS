using LIMS.Domain.Organisation;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LIMS.Infrastructure.Persistence.Configurations;

internal sealed class ServiceUnitConfiguration : IEntityTypeConfiguration<ServiceUnit>
{
    private static readonly DateTimeOffset SeedDate = new(2026, 12, 7, 0, 0, 0, TimeSpan.Zero);

    public void Configure(EntityTypeBuilder<ServiceUnit> builder)
    {
        builder.ToTable("ServiceUnits");
        builder.Property(u => u.Code).HasMaxLength(ServiceUnit.CodeMaxLength).IsRequired();
        builder.Property(u => u.Name).HasMaxLength(ServiceUnit.NameMaxLength).IsRequired();
        builder.HasIndex(u => u.Code).IsUnique();

        // Units named in URS 1.2 / 3.1.1. Full names to be confirmed by BKPT.
        builder.HasData(
            new { Id = 1, Code = "G-TACR", Name = "G-TACR", IsActive = true, CreatedAt = SeedDate },
            new { Id = 2, Code = "UPKS", Name = "UPKS", IsActive = true, CreatedAt = SeedDate },
            new { Id = 3, Code = "UKJK", Name = "UKJK", IsActive = true, CreatedAt = SeedDate },
            new { Id = 4, Code = "UKTP", Name = "UKTP", IsActive = true, CreatedAt = SeedDate });
    }
}
