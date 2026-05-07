using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GitInsight.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class DenormalizeTenantId : Migration
    {
        // Backfills TenantId on Issue/Label/Milestone (from Repository) and
        // DashboardFolder (from Dashboard). The model snapshot under HEAD
        // already declared these columns (drift from a deleted migration),
        // so this migration brings the real DB schema back in sync with it.
        // Adds TenantId columns (added nullable, back-filled, then made NOT
        // NULL) plus indexes for tenant-scoped queries.

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // -------- Issues --------
            migrationBuilder.AddColumn<Guid>(
                name: "TenantId",
                table: "Issues",
                type: "uuid",
                nullable: true);

            migrationBuilder.Sql(@"
                UPDATE ""Issues"" i
                SET ""TenantId"" = r.""TenantId""
                FROM ""Repositories"" r
                WHERE i.""RepositoryId"" = r.""Id"";
            ");

            migrationBuilder.AlterColumn<Guid>(
                name: "TenantId",
                table: "Issues",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Issues_TenantId",
                table: "Issues",
                column: "TenantId");

            // -------- Labels --------
            migrationBuilder.AddColumn<Guid>(
                name: "TenantId",
                table: "Labels",
                type: "uuid",
                nullable: true);

            migrationBuilder.Sql(@"
                UPDATE ""Labels"" l
                SET ""TenantId"" = r.""TenantId""
                FROM ""Repositories"" r
                WHERE l.""RepositoryId"" = r.""Id"";
            ");

            migrationBuilder.AlterColumn<Guid>(
                name: "TenantId",
                table: "Labels",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Labels_TenantId",
                table: "Labels",
                column: "TenantId");

            // -------- Milestones --------
            migrationBuilder.AddColumn<Guid>(
                name: "TenantId",
                table: "Milestones",
                type: "uuid",
                nullable: true);

            migrationBuilder.Sql(@"
                UPDATE ""Milestones"" m
                SET ""TenantId"" = r.""TenantId""
                FROM ""Repositories"" r
                WHERE m.""RepositoryId"" = r.""Id"";
            ");

            migrationBuilder.AlterColumn<Guid>(
                name: "TenantId",
                table: "Milestones",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Milestones_TenantId",
                table: "Milestones",
                column: "TenantId");

            // -------- DashboardFolders --------
            migrationBuilder.AddColumn<Guid>(
                name: "TenantId",
                table: "DashboardFolders",
                type: "uuid",
                nullable: true);

            migrationBuilder.Sql(@"
                UPDATE ""DashboardFolders"" f
                SET ""TenantId"" = d.""TenantId""
                FROM ""Dashboards"" d
                WHERE f.""DashboardId"" = d.""Id"";
            ");

            migrationBuilder.AlterColumn<Guid>(
                name: "TenantId",
                table: "DashboardFolders",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_DashboardFolders_TenantId",
                table: "DashboardFolders",
                column: "TenantId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(name: "IX_DashboardFolders_TenantId", table: "DashboardFolders");
            migrationBuilder.DropColumn(name: "TenantId", table: "DashboardFolders");

            migrationBuilder.DropIndex(name: "IX_Milestones_TenantId", table: "Milestones");
            migrationBuilder.DropColumn(name: "TenantId", table: "Milestones");

            migrationBuilder.DropIndex(name: "IX_Labels_TenantId", table: "Labels");
            migrationBuilder.DropColumn(name: "TenantId", table: "Labels");

            migrationBuilder.DropIndex(name: "IX_Issues_TenantId", table: "Issues");
            migrationBuilder.DropColumn(name: "TenantId", table: "Issues");
        }
    }
}
