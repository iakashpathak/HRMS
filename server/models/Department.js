import mongoose from "mongoose";

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Department name is required"],
      trim: true,
      maxlength: 100,
      unique: true,
    },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.Department || mongoose.model("Department", departmentSchema);
