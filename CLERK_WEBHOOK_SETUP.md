# Clerk-MongoDB Sync Setup Guide

## Overview
This document guides you through setting up the Clerk webhook to automatically sync user deletions (and other user events) with MongoDB.

## What Was Changed

### 1. **Backend Dependencies**
- Added `svix` package for webhook signature verification

### 2. **Environment Variables**
Add this to your `.env` file:
```
CLERK_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxx
```

### 3. **Code Changes**

#### Updated Files:
- `src/lib/env.js` - Added `CLERK_WEBHOOK_SECRET` environment variable
- `src/server.js` - Added raw body capture middleware for webhook verification
- `src/controllers/authController.js` - Added `handleClerkWebhook()` function
- `src/routes/authRoute.js` - Added webhook route endpoint

#### New Webhook Endpoint:
- **Route:** `POST /api/auth/webhook/clerk`
- **Purpose:** Handles user events from Clerk
- **Security:** Verifies webhook signature using Clerk's webhook secret

## How It Works

### Events Handled:
1. **user.created** - Syncs new Clerk user to MongoDB
2. **user.updated** - Updates user profile (name, email, image) in MongoDB
3. **user.deleted** - Deletes user and ALL associated data from MongoDB:
   - User document
   - Sessions
   - Activity logs
   - Moderation reports

## Setup Instructions

### Step 1: Get Your Webhook Secret
1. Go to [Clerk Dashboard](https://dashboard.clerk.com)
2. Navigate to **Webhooks** in the left sidebar
3. Click **+ Add Endpoint**
4. Enter webhook URL: `https://your-domain.com/api/auth/webhook/clerk`
5. Subscribe to these events:
   - `user.created`
   - `user.updated`
   - `user.deleted`
6. Click **Create**
7. Copy the **Signing Secret** (starts with `whsec_`)

### Step 2: Set Environment Variable
Add the webhook secret to your `.env` file:
```bash
CLERK_WEBHOOK_SECRET=whsec_your_secret_here
```

### Step 3: Deploy
Deploy your updated backend code to your hosting platform (Vercel, Render, etc.)

### Step 4: Test the Webhook
To test if the webhook is working:

1. **Test with a development user:**
   - Create a new user in Clerk
   - Check MongoDB to verify the user was synced
   - Delete the user in Clerk
   - Verify all related data was deleted from MongoDB

2. **Monitor logs:**
   - Watch server logs for messages like:
     ```
     [Clerk Webhook] Event: user.deleted
     [Clerk Sync] User deleted: user_xxxxx (user@example.com)
     ```

## Troubleshooting

### "CLERK_WEBHOOK_SECRET is not configured"
- **Issue:** The environment variable is missing
- **Solution:** Add `CLERK_WEBHOOK_SECRET=whsec_...` to your `.env`

### "Invalid webhook signature"
- **Issue:** The webhook secret is incorrect
- **Solution:** 
  1. Go back to Clerk Dashboard → Webhooks
  2. Copy the correct signing secret
  3. Update your `.env` file
  4. Restart the server

### User not syncing from Clerk
- **Issue:** New Clerk users aren't appearing in MongoDB
- **Solution:**
  1. Verify the webhook is successfully created in Clerk Dashboard
  2. Check server logs for webhook delivery errors
  3. Test manual webhook delivery from Clerk Dashboard
  4. Ensure the endpoint URL is publicly accessible

### "Database unavailable" error
- **Issue:** Webhook handler can't connect to MongoDB
- **Solution:** 
  1. Verify MongoDB connection string in `DB_URL`
  2. Check if MongoDB is running
  3. Test other API endpoints to confirm DB connectivity

## Data Deleted When User is Deleted

When a user account is deleted in Clerk, the following MongoDB data is automatically removed:
- User document
- All sessions created by the user
- All activity logs for the user
- All moderation reports filed by the user

This ensures complete data cleanup and GDPR compliance.

## Future Enhancements

Consider adding:
- Scheduled cleanup of orphaned records
- Audit trail for deletions
- Email notifications on user deletion
- Backups before cascading deletes
- Manual sync endpoint for admin panel
