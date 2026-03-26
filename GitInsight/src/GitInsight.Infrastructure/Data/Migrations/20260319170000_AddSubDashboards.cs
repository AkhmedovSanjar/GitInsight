using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GitInsight.Infrastructure.Data.Migrations
{
    public partial class AddSubDashboards : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SubDashboards",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    IsSystemDefault = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SubDashboards", x => x.Id);
                });

            migrationBuilder.AddColumn<Guid>(
                name: "SubDashboardId",
                table: "Dashboards",
                type: "uuid",
                nullable: true);

            migrationBuilder.Sql(
                """
                INSERT INTO "SubDashboards" ("Id", "TenantId", "Name", "SortOrder", "IsSystemDefault", "CreatedAt", "UpdatedAt")
                SELECT (
                    substring(md5("Id"::text || '-general-subdashboard') from 1 for 8) || '-' ||
                    substring(md5("Id"::text || '-general-subdashboard') from 9 for 4) || '-' ||
                    substring(md5("Id"::text || '-general-subdashboard') from 13 for 4) || '-' ||
                    substring(md5("Id"::text || '-general-subdashboard') from 17 for 4) || '-' ||
                    substring(md5("Id"::text || '-general-subdashboard') from 21 for 12)
                )::uuid,
                "Id",
                'General',
                0,
                TRUE,
                CURRENT_TIMESTAMP,
                CURRENT_TIMESTAMP
                FROM "Tenants";
                """);

            migrationBuilder.Sql(
                """
                UPDATE "Dashboards" AS d
                SET "SubDashboardId" = s."Id"
                FROM "SubDashboards" AS s
                WHERE s."TenantId" = d."TenantId"
                  AND s."IsSystemDefault" = TRUE;
                """);

            migrationBuilder.AlterColumn<Guid>(
                name: "SubDashboardId",
                table: "Dashboards",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_SubDashboards_TenantId",
                table: "SubDashboards",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_SubDashboards_TenantId_SortOrder",
                table: "SubDashboards",
                columns: new[] { "TenantId", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_Dashboards_SubDashboardId",
                table: "Dashboards",
                column: "SubDashboardId");

            migrationBuilder.CreateIndex(
                name: "IX_Dashboards_TenantId_SubDashboardId",
                table: "Dashboards",
                columns: new[] { "TenantId", "SubDashboardId" });

            migrationBuilder.AddForeignKey(
                name: "FK_Dashboards_SubDashboards_SubDashboardId",
                table: "Dashboards",
                column: "SubDashboardId",
                principalTable: "SubDashboards",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Dashboards_SubDashboards_SubDashboardId",
                table: "Dashboards");

            migrationBuilder.DropIndex(
                name: "IX_Dashboards_SubDashboardId",
                table: "Dashboards");

            migrationBuilder.DropIndex(
                name: "IX_Dashboards_TenantId_SubDashboardId",
                table: "Dashboards");

            migrationBuilder.DropColumn(
                name: "SubDashboardId",
                table: "Dashboards");

            migrationBuilder.DropTable(
                name: "SubDashboards");
        }
    }
}
