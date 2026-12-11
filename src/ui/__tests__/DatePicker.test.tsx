// The calendar dropdown (v0.65, moved from minty-onboarding-web's MintyDatePicker with its TODAY
// badge tests): the picked day, the limits, Today inside the cap, Clear, and the field's states.

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { DatePicker } from "../DatePicker";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayIso = () => iso(new Date());

function Held(props: {
  initial?: string;
  maxDate?: string;
  minDate?: string;
  clearable?: boolean;
}) {
  const [value, setValue] = useState(props.initial ?? "");
  return (
    <>
      <DatePicker
        value={value}
        onChange={setValue}
        maxDate={props.maxDate}
        minDate={props.minDate}
        clearable={props.clearable}
      />
      <output data-testid="value">{value}</output>
    </>
  );
}

describe("DatePicker", () => {
  it("shows the day as every app writes it, or the placeholder", () => {
    const { rerender } = render(<DatePicker value="2026-09-05" onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: /05 Sep 2026/ })).toBeInTheDocument();
    rerender(<DatePicker value="" onChange={vi.fn()} placeholder="Pick the day" />);
    expect(screen.getByRole("button", { name: /Pick the day/ })).toBeInTheDocument();
  });

  it("picks a day from the month and closes", async () => {
    render(<Held initial="2026-09-05" />);
    await userEvent.click(screen.getByRole("button", { name: /05 Sep 2026/ }));
    expect(screen.getByRole("dialog", { name: "Choose a date" })).toBeInTheDocument();
    expect(screen.getByText("September 2026")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "12 Sep 2026" }));

    expect(screen.getByTestId("value")).toHaveTextContent("2026-09-12");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("greys out the days past maxDate and before minDate, and stops the arrows there", async () => {
    render(<Held initial="2026-09-15" minDate="2026-09-10" maxDate="2026-09-20" />);
    await userEvent.click(screen.getByRole("button", { name: /15 Sep 2026/ }));

    expect(screen.getByRole("button", { name: "21 Sep 2026" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "09 Sep 2026" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "20 Sep 2026" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled();
  });

  it("Today never picks past maxDate (the browser's clock may be ahead)", async () => {
    const cap = new Date();
    cap.setDate(cap.getDate() - 2);
    render(<Held maxDate={iso(cap)} />);
    await userEvent.click(screen.getByRole("button", { name: /Select a date/ }));
    await userEvent.click(screen.getByRole("button", { name: "Today" }));

    expect(screen.getByTestId("value")).toHaveTextContent(iso(cap));
  });

  it("Clear empties the value, and is left out when not clearable", async () => {
    const { unmount } = render(<Held initial="2026-09-05" />);
    await userEvent.click(screen.getByRole("button", { name: /05 Sep 2026/ }));
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByTestId("value")).toBeEmptyDOMElement();
    unmount();

    render(<Held initial="2026-09-05" clearable={false} />);
    await userEvent.click(screen.getByRole("button", { name: /05 Sep 2026/ }));
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });

  it("closes on Escape", async () => {
    render(<Held initial="2026-09-05" />);
    await userEvent.click(screen.getByRole("button", { name: /05 Sep 2026/ }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("takes a field's id and description, the danger ring, and can be disabled", () => {
    render(
      <DatePicker
        value=""
        onChange={vi.fn()}
        id="start"
        aria-describedby="start-note"
        invalid
        disabled
      />,
    );
    const trigger = screen.getByRole("button", { name: /Select a date/ });
    expect(trigger).toHaveAttribute("id", "start");
    expect(trigger).toHaveAttribute("aria-describedby", "start-note");
    expect(trigger.className).toContain("border-action-danger");
    expect(trigger).toBeDisabled();
  });
});

describe("DatePicker's TODAY badge", () => {
  it("shows beside today by default", () => {
    const { container } = render(<DatePicker value={todayIso()} onChange={vi.fn()} />);
    expect(container.querySelector("[data-date-picker-today]")).not.toBeNull();
  });

  it("is left out with todayTag={false}", () => {
    const { container } = render(
      <DatePicker value={todayIso()} onChange={vi.fn()} todayTag={false} />,
    );
    expect(container.querySelector("[data-date-picker-today]")).toBeNull();
  });
});
