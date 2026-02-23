using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GitInsight.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddAdvancedDashboardConfiguration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DashboardType",
                table: "Dashboards",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "Overview");

            migrationBuilder.AddColumn<string>(
                name: "IssueType",
                table: "Dashboards",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "All");

            migrationBuilder.AddColumn<string[]>(
                name: "ProjectIds",
                table: "Dashboards",
                type: "text[]",
                nullable: false,
                defaultValue: new string[0]);

            migrationBuilder.AddColumn<string[]>(
                name: "RepositoryIds",
                table: "Dashboards",
                type: "text[]",
                nullable: false,
                defaultValue: new string[0]);

            migrationBuilder.AddColumn<bool>(
                name: "ShowContributors",
                table: "Dashboards",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DashboardType",
                table: "Dashboards");

            migrationBuilder.DropColumn(
                name: "IssueType",
                table: "Dashboards");

            migrationBuilder.DropColumn(
                name: "ProjectIds",
                table: "Dashboards");

            migrationBuilder.DropColumn(
                name: "RepositoryIds",
                table: "Dashboards");

            migrationBuilder.DropColumn(
                name: "ShowContributors",
                table: "Dashboards");
        }
    }
}
