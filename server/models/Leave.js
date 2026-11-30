import mongoose from "mongoose";

export const LEAVE_TYPES = ["Casual", "Sick", "Earned"];
export const LEAVE_STATUSES = ["Pending", "Approved", "Rejected"];

const leaveSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true, index: true },
    leaveType: { type: String, enum: LEAVE_TYPES, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    reason: { type: String, trim: true, maxlength: 500, required: [true, "Reason is required"] },
    status: { type: String, enum: LEAVE_STATUSES, default: "Pending" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewNote: { type: String, trim: true, maxlength: 300, default: "" },
    reviewedAt: { type: Date, default: null },
    // number of working days (calculated field, stored for reporting)
    days: { type: Number, default: 1 },
  },
  { timestamps: true }
);

leaveSchema.index({ employee: 1, status: 1 });

leaveSchema.pre("save", function (next) {
  if (this.startDate && this.endDate) {
    const diff = Math.ceil((this.endDate - this.startDate) / (1000 * 60 * 60 * 24)) + 1;
    this.days = Math.max(1, diff);
  }
  next();
});

export default mongoose.models.Leave || mongoose.model("Leave", leaveSchema);
