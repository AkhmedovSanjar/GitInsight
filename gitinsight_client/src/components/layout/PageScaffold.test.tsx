import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PageHeader from "./PageHeader";
import { DataPanel, InlineNotice, StatPillRow } from "./PageScaffold";

describe("page scaffold components", () => {
  it("renders the richer page header with meta and actions", () => {
    render(
      <PageHeader
        eyebrow="Workspace"
        title="Repositories"
        description="Connected repositories."
        meta={<span>Scoped</span>}
        actions={<button type="button">Refresh</button>}
      />,
    );

    expect(screen.getByText("Workspace")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Repositories" })).toBeTruthy();
    expect(screen.getByText("Connected repositories.")).toBeTruthy();
    expect(screen.getByText("Scoped")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeTruthy();
  });

  it("renders compact stat pills and a panel footer", () => {
    render(
      <div>
        <StatPillRow items={[{ label: "Open", value: 12 }, { label: "Closed", value: 6 }]} />
        <DataPanel title="Inventory" footer={<div>Footer text</div>}>
          <div>Panel body</div>
        </DataPanel>
      </div>,
    );

    expect(screen.getByText("Open")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Inventory" })).toBeTruthy();
    expect(screen.getByText("Panel body")).toBeTruthy();
    expect(screen.getByText("Footer text")).toBeTruthy();
  });

  it("renders inline notices with title and description", () => {
    render(<InlineNotice title="Needs attention" description="Something happened." />);

    expect(screen.getByText("Needs attention")).toBeTruthy();
    expect(screen.getByText("Something happened.")).toBeTruthy();
  });
});
