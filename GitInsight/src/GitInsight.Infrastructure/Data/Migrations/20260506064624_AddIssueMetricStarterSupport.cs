using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GitInsight.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddIssueMetricStarterSupport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_name = 'Tenants'
                          AND column_name = 'HasSeededIssueMetricsStarter'
                    ) THEN
                        ALTER TABLE "Tenants"
                        ADD COLUMN "HasSeededIssueMetricsStarter" boolean NOT NULL DEFAULT FALSE;
                    END IF;
                END $$;
                """);

            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_name = 'Dashboards'
                          AND column_name = 'IssueMetricDisplayMode'
                    ) THEN
                        ALTER TABLE "Dashboards"
                        ADD COLUMN "IssueMetricDisplayMode" character varying(50) NOT NULL DEFAULT 'DailyChart';
                    END IF;
                END $$;
                """);

            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_name = 'Dashboards'
                          AND column_name = 'IssueMetricKey'
                    ) THEN
                        ALTER TABLE "Dashboards"
                        ADD COLUMN "IssueMetricKey" character varying(50) NOT NULL DEFAULT 'BugTotal';
                    END IF;
                END $$;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""ALTER TABLE "Tenants" DROP COLUMN IF EXISTS "HasSeededIssueMetricsStarter";""");
            migrationBuilder.Sql("""ALTER TABLE "Dashboards" DROP COLUMN IF EXISTS "IssueMetricDisplayMode";""");
            migrationBuilder.Sql("""ALTER TABLE "Dashboards" DROP COLUMN IF EXISTS "IssueMetricKey";""");
        }
    }
}
