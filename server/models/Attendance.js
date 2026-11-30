import mongoose from "mongoose";

export const ATTENDANCE_STATUSES = ["Present", "Absent", "Late", "Half-Day", "On Leave"];

const attendanceSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true, index: true },
    date: { type: Date, required: true }, // stored as start-of-day UTC
    checkIn: { type: Date, default: null },
    checkOut: { type: Date, default: null },
    status: { type: String, enum: ATTENDANCE_STATUSES, default: "Present" },
    workHours: { type: Number, default: 0 }, // calculated on checkout
    notes: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { timestamps: true }
);

// One record per employee per calendar day
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

// Calculate work hours when checking out
attendanceSchema.pre("save", function (next) {
  if (this.checkIn && this.checkOut) {
    const ms = this.checkOut.getTime() - this.checkIn.getTime();
    this.workHours = Math.round((ms / (1000 * 60 * 60)) * 100) / 100; // hours, 2 decimal
  }
  next();
});

export default mongoose.models.Attendance || mongoose.model("Attendance", attendanceSchema);
