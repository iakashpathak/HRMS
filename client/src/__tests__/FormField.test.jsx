import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import FormField from "../components/FormField";

describe("FormField", () => {
  it("renders native child controls and connects them to their label", () => {
    render(
      <FormField label="Department" error="Choose a department">
        <select>
          <option value="">Choose one</option>
        </select>
      </FormField>
    );

    expect(screen.getByLabelText("Department")).toHaveValue("");
    expect(screen.getByLabelText("Department")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Department")).toHaveClass("input-error");
    expect(screen.getByText("Choose a department")).toBeInTheDocument();
  });

  it("keeps render-prop controls supported", () => {
    render(
      <FormField label="Notes">
        {(props) => <textarea {...props} defaultValue="Existing note" />}
      </FormField>
    );

    expect(screen.getByLabelText("Notes")).toHaveValue("Existing note");
  });
});
