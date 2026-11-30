import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Dashboard from "../pages/Dashboard";
import * as dashboardService from "../services/dashboardService";
import * as hrmService from "../services/hrmService";
import { renderWithProviders, testUser } from "./renderWithProviders";

vi.mock("../services/dashboardService");
vi.mock("../services/hrmService");

describe("Dashboard page", () => {
  beforeEach(() => vi.resetAllMocks());

  it("renders the employee's personal task dashboard", async () => {
    dashboardService.getDashboard.mockResolvedValue({
      stats: { completedTasks: 3, pendingTasks: 2, completionRate: 60, overdueTasks: 1 },
      upcomingTasks: [{ _id: "t1", title: "Submit report", project: { name: "Alpha" } }],
    });

    renderWithProviders(<Dashboard />, { auth: { user: testUser } });

    expect(await screen.findByText("Completed Tasks")).toBeInTheDocument();
    expect(screen.getByText("3", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText("Submit report")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /mark attendance/i })).toHaveAttribute("href", "/attendance");
  });

  it("shows workforce metrics and attendance data to admins", async () => {
    hrmService.getHRMDashboard.mockResolvedValue({
      stats: {
        totalEmployees: 8,
        activeEmployees: 7,
        totalDepartments: 2,
        presentToday: 5,
        absentToday: 1,
        onLeaveToday: 1,
        pendingLeaves: 2,
        totalTasks: 10,
        completedTasks: 6,
        pendingTasks: 2,
        inProgressTasks: 2,
        taskCompletionRate: 60,
      },
      attendanceTrend: [{ date: "2026-01-01", present: 5 }],
      departmentDistribution: [{ department: "Engineering", count: 4 }],
    });

    renderWithProviders(<Dashboard />, { auth: { user: { ...testUser, role: "admin" } } });

    expect(await screen.findByText("Total Employees")).toBeInTheDocument();
    expect(screen.getByText("Present Today")).toBeInTheDocument();
    expect(screen.getByText("Engineering")).toBeInTheDocument();
    expect(screen.getByText("60%")).toBeInTheDocument();
  });

  it("shows a retryable error when the dashboard API fails", async () => {
    dashboardService.getDashboard.mockRejectedValue({ response: { data: { message: "Database is unavailable." } } });
    renderWithProviders(<Dashboard />, { auth: { user: testUser } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Database is unavailable.");
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
