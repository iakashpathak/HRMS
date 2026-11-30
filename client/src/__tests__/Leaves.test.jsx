import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Leaves from "../pages/Leaves";
import * as leaveService from "../services/leaveService";
import { renderWithProviders } from "./renderWithProviders";

vi.mock("../services/leaveService", () => ({
  applyLeave: vi.fn(),
  cancelLeave: vi.fn(),
  getMyLeaveBalance: vi.fn(),
  getMyLeaves: vi.fn(),
  listLeaves: vi.fn(),
  reviewLeave: vi.fn(),
}));

describe("Employee leave workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    leaveService.getMyLeaves.mockResolvedValue([]);
    leaveService.getMyLeaveBalance.mockResolvedValue({
      year: 2026,
      balances: {
        Casual: { entitlement: 10, used: 0, remaining: 10 },
        Sick: { entitlement: 10, used: 0, remaining: 10 },
        Earned: { entitlement: 10, used: 0, remaining: 10 },
      },
    });
    leaveService.applyLeave.mockResolvedValue({});
  });

  it("opens the request form and submits a leave request", async () => {
    renderWithProviders(<Leaves />, { auth: { user: { _id: "employee-1", role: "user" } } });

    await screen.findByText("No leave requests");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(screen.getAllByRole("button", { name: /apply for leave/i })[0]);
    expect(screen.getByRole("dialog", { name: "Apply for Leave" })).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Leave Type *"), "Sick");
    fireEvent.change(screen.getByLabelText("Start Date *"), { target: { value: "2026-12-10" } });
    fireEvent.change(screen.getByLabelText("End Date *"), { target: { value: "2026-12-11" } });
    await userEvent.type(screen.getByLabelText("Reason *"), "Medical appointment");
    await userEvent.click(screen.getByRole("button", { name: "Submit Request" }));

    await waitFor(() => {
      expect(leaveService.applyLeave).toHaveBeenCalledWith({
        leaveType: "Sick",
        startDate: "2026-12-10",
        endDate: "2026-12-11",
        reason: "Medical appointment",
      });
    });
    expect(await screen.findByText("Leave request submitted!")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
