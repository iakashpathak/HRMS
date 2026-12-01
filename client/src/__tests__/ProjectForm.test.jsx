import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ProjectForm from "../components/ProjectForm";

const employees = [
  { _id: "e1", employeeId: "EMP-0001", status: "Active", user: { _id: "u1", name: "Asha" } },
  { _id: "e2", employeeId: "EMP-0002", status: "Active", user: { _id: "u2", name: "Ravi" } },
];

describe("ProjectForm", () => {
  it("submits selected project members and keeps existing members selected", async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(
      <ProjectForm
        initial={{ name: "Launch", assignedEmployees: [{ _id: "u1", name: "Asha" }] }}
        employees={employees}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />
    );

    expect(screen.getByRole("checkbox", { name: /asha/i })).toBeChecked();
    await userEvent.click(screen.getByRole("checkbox", { name: /ravi/i }));
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Launch", assignedEmployees: ["u1", "u2"] })
      )
    );
  });
});
