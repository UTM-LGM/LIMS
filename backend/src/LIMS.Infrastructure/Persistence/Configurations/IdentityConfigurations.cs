using LIMS.Domain.Customers;
using LIMS.Domain.Identity;
using LIMS.Domain.Organisation;
using LIMS.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LIMS.Infrastructure.Persistence.Configurations;

internal sealed class AppUserConfiguration : IEntityTypeConfiguration<AppUser>
{
    public void Configure(EntityTypeBuilder<AppUser> builder)
    {
        builder.ToTable("Users");
        builder.Property(u => u.FirstName).HasMaxLength(100).IsRequired();
        builder.Property(u => u.LastName).HasMaxLength(100).IsRequired();
        builder.Property(u => u.UserType).HasConversion<string>().HasMaxLength(20);
        builder.Property(u => u.TemporaryPasswordHash).HasMaxLength(500);
    }
}

internal sealed class AppRoleConfiguration : IEntityTypeConfiguration<AppRole>
{
    // Fixed ids so roles are created by the migration in every environment.
    internal static readonly IReadOnlyDictionary<string, Guid> RoleIds = new Dictionary<string, Guid>
    {
        [RoleNames.Customer] = Guid.Parse("6f1d3c2a-0001-4a8e-9b1a-1c0de0000001"),
        [RoleNames.Admin] = Guid.Parse("6f1d3c2a-0002-4a8e-9b1a-1c0de0000002"),
        [RoleNames.Operator] = Guid.Parse("6f1d3c2a-0003-4a8e-9b1a-1c0de0000003"),
        [RoleNames.Supervisor] = Guid.Parse("6f1d3c2a-0004-4a8e-9b1a-1c0de0000004"),
        [RoleNames.Signatory] = Guid.Parse("6f1d3c2a-0005-4a8e-9b1a-1c0de0000005"),
        [RoleNames.SystemManager] = Guid.Parse("6f1d3c2a-0006-4a8e-9b1a-1c0de0000006"),
    };

    public void Configure(EntityTypeBuilder<AppRole> builder)
    {
        builder.ToTable("Roles");
        builder.HasData(RoleIds.Select(r => new AppRole(r.Key)
        {
            Id = r.Value,
            NormalizedName = r.Key.ToUpperInvariant(),
            ConcurrencyStamp = r.Value.ToString(),
        }));
    }
}

internal sealed class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.ToTable("RefreshTokens");
        builder.Property(t => t.TokenHash).HasMaxLength(100).IsRequired();
        builder.Property(t => t.ReplacedByTokenHash).HasMaxLength(100);
        builder.HasIndex(t => t.TokenHash).IsUnique();
        builder.HasIndex(t => t.UserId);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class CustomerProfileConfiguration : IEntityTypeConfiguration<CustomerProfile>
{
    public void Configure(EntityTypeBuilder<CustomerProfile> builder)
    {
        builder.ToTable("CustomerProfiles");
        builder.HasIndex(p => p.UserId).IsUnique();
        builder.HasIndex(p => p.MyLesenId);
        builder.HasOne<AppUser>().WithOne().HasForeignKey<CustomerProfile>(p => p.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.Property(p => p.MyLesenId).HasMaxLength(50);
        builder.Property(p => p.Company).HasMaxLength(200).IsRequired();
        builder.Property(p => p.AddressLine1).HasMaxLength(200).IsRequired();
        builder.Property(p => p.AddressLine2).HasMaxLength(200);
        builder.Property(p => p.Postcode).HasMaxLength(20).IsRequired();
        builder.Property(p => p.City).HasMaxLength(100).IsRequired();
        builder.Property(p => p.State).HasMaxLength(100).IsRequired();
        builder.Property(p => p.CountryIso).HasMaxLength(2).IsFixedLength().IsRequired();
        builder.Property(p => p.DialCode).HasMaxLength(8).IsRequired();
        builder.Property(p => p.ContactNumber).HasMaxLength(20).IsRequired();
        builder.Ignore(p => p.IsOverseas);
    }
}

internal sealed class StaffUnitAssignmentConfiguration : IEntityTypeConfiguration<StaffUnitAssignment>
{
    public void Configure(EntityTypeBuilder<StaffUnitAssignment> builder)
    {
        builder.ToTable("StaffUnitAssignments");
        builder.HasKey(a => new { a.UserId, a.ServiceUnitId });
        builder.HasOne<AppUser>().WithMany().HasForeignKey(a => a.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(a => a.ServiceUnit).WithMany().HasForeignKey(a => a.ServiceUnitId).OnDelete(DeleteBehavior.Restrict);
    }
}
