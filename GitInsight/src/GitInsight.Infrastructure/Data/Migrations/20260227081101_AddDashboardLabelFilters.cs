using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GitInsight.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddDashboardLabelFilters : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "LabelFilterMode",
                table: "Dashboards",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "AllIssues");

            migrationBuilder.AddColumn<string[]>(
                name: "LabelIds",
                table: "Dashboards",
                type: "text[]",
                nullable: false,
                defaultValue: new string[0]);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "LabelFilterMode",
                table: "Dashboards");

            migrationBuilder.DropColumn(
                name: "LabelIds",
                table: "Dashboards");
        }
    }
}
