import { z } from "zod";

// Plain, friendly wording for the most common input mistakes (shown next to form fields).
z.config({
  customError: (issue) => {
    if (issue.code === "invalid_type") {
      return issue.input === undefined ? "This is required." : "That doesn't look right.";
    }
    return undefined; // keep Zod's default for everything else
  },
});
