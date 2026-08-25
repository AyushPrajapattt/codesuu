import { createClerkClient } from "@clerk/express";

// Shared Clerk admin client — used by protectRoute and adminController
const clerk = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY,
});

export default clerk;
