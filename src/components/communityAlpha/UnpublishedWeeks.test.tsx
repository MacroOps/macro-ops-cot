import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UnpublishedWeeks } from "./UnpublishedWeeks";

describe("Community Alpha unpublished weeks", () => {
  it("shows nothing when every staging week is on the members' page", () => {
    const { container } = render(<UnpublishedWeeks weeks={[]} onPublish={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("lists each held week with its own publish button", () => {
    render(<UnpublishedWeeks weeks={["2026-12-11", "2026-10-23"]} onPublish={vi.fn()} />);
    expect(screen.getByText("Week ending 12/11/2026")).toBeInTheDocument();
    expect(screen.getByText("Week ending 10/23/2026")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Publish to members" })).toHaveLength(2);
  });

  it("publishes only after confirming, and only the chosen week", async () => {
    const onPublish = vi.fn().mockResolvedValue(undefined);
    render(<UnpublishedWeeks weeks={["2026-12-11", "2026-10-23"]} onPublish={onPublish} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Publish to members" })[1]);
    expect(onPublish).not.toHaveBeenCalled();
    expect(screen.getByText("Publish week ending 10/23/2026?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Publish$/ }));
    await waitFor(() => expect(onPublish).toHaveBeenCalledTimes(1));
    expect(onPublish).toHaveBeenCalledWith("2026-10-23");
  });

  it("cancelling publishes nothing, and a failure is shown", async () => {
    const onPublish = vi.fn().mockRejectedValue(new Error("Publishing is staff-only"));
    render(<UnpublishedWeeks weeks={["2026-12-11"]} onPublish={onPublish} />);
    fireEvent.click(screen.getByRole("button", { name: "Publish to members" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onPublish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Publish to members" }));
    fireEvent.click(screen.getByRole("button", { name: /^Publish$/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not publish 12/11/2026: Publishing is staff-only");
  });
});
