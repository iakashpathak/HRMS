import mongoose from "mongoose";

const feedbackSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    feedback: { type: String, required: true, trim: true, minlength: 2, maxlength: 1500 },
  },
  { timestamps: true }
);

feedbackSchema.index({ employee: 1, month: 1, createdAt: -1 });

export default mongoose.models.PerformanceFeedback || mongoose.model("PerformanceFeedback", feedbackSchema);
