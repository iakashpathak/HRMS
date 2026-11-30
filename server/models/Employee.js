import mongoose from "mongoose";

// Auto-generate EMP IDs like EMP-0001, EMP-0002, ...
async function generateEmployeeId() {
  const last = await mongoose.models.Employee.findOne({}, { employeeId: 1 }).sort({ createdAt: -1 }).lean();
  if (!last?.employeeId) return "EMP-0001";
  const num = parseInt(last.employeeId.replace("EMP-", ""), 10);
  return `EMP-${String(num + 1).padStart(4, "0")}`;
}

const employeeSchema = new mongoose.Schema(
  {
    // Link to User account for login
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    employeeId: { type: String, unique: true, index: true },
    phone: { type: String, trim: true, maxlength: 20, default: "" },
    designation: { type: String, trim: true, maxlength: 100, default: "" },
    department: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null, index: true },
    joiningDate: { type: Date, default: null },
    status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
    // Address / extra info
    address: { type: String, trim: true, maxlength: 300, default: "" },
    // Profile avatar URL (optional)
    avatar: { type: String, default: "" },
  },
  { timestamps: true }
);

employeeSchema.pre("save", async function (next) {
  if (!this.employeeId) {
    this.employeeId = await generateEmployeeId();
  }
  next();
});

// Virtual: populate name/email from User
employeeSchema.virtual("name", { ref: "User", localField: "user", foreignField: "_id", justOne: true, options: { select: "name" } });

export default mongoose.models.Employee || mongoose.model("Employee", employeeSchema);
