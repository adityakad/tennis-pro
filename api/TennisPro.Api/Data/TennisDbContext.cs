using Microsoft.EntityFrameworkCore;
using TennisPro.Api.Models;

namespace TennisPro.Api.Data;

public class TennisDbContext(DbContextOptions<TennisDbContext> options) : DbContext(options)
{
    public DbSet<Player> Players => Set<Player>();
    public DbSet<Match> Matches => Set<Match>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Player>(e =>
        {
            e.HasKey(p => p.Id);
            e.Property(p => p.Id).HasMaxLength(32);
            e.Property(p => p.Tour).HasMaxLength(3);
            e.Property(p => p.FirstName).HasMaxLength(80);
            e.Property(p => p.LastName).HasMaxLength(80);
            e.Property(p => p.Country).HasMaxLength(3);
            e.Property(p => p.Hand).HasMaxLength(1);
            e.Ignore(p => p.FullName);
            e.HasIndex(p => new { p.Tour, p.Rank });
        });

        b.Entity<Match>(e =>
        {
            e.HasKey(m => m.Id);
            e.Property(m => m.Tour).HasMaxLength(3);
            e.Property(m => m.Tournament).HasMaxLength(120);
            e.Property(m => m.Surface).HasMaxLength(10);
            e.Property(m => m.Round).HasMaxLength(5);
            e.Property(m => m.Score).HasMaxLength(60);

            e.HasOne(m => m.Winner).WithMany().HasForeignKey(m => m.WinnerId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(m => m.Loser).WithMany().HasForeignKey(m => m.LoserId).OnDelete(DeleteBehavior.Restrict);

            e.HasIndex(m => m.Date);
            e.HasIndex(m => m.WinnerId);
            e.HasIndex(m => m.LoserId);
            e.HasIndex(m => new { m.Tour, m.Tournament });
        });
    }
}
