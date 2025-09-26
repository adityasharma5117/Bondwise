# BondWise Setup Instructions

## 🚀 Quick Start Guide

This guide will help you set up the enhanced BondWise application with Supabase authentication, real trading functionality, AI recommendations, and fractional ownership.

## 📋 Prerequisites

- Node.js 18+ installed
- npm or yarn package manager
- A Supabase account (free tier available)
- A PostgreSQL database (Supabase provides this)

## 🔧 Step 1: Install Dependencies

```bash
cd SEBI-BondWise
npm install
```

## 🗄️ Step 2: Set Up Supabase

### 2.1 Create Supabase Project

1. Go to [supabase.com](https://supabase.com)
2. Sign up/Login and create a new project
3. Choose a region close to your users
4. Wait for the project to be created (2-3 minutes)

### 2.2 Get Supabase Credentials

1. Go to **Settings** → **API** in your Supabase dashboard
2. Copy the following values:
   - **Project URL** (e.g., `https://your-project.supabase.co`)
   - **Anon/Public Key** (starts with `eyJ...`)
   - **Service Role Key** (starts with `eyJ...`)

### 2.3 Set Up Environment Variables

1. Copy the example environment file:
   ```bash
   cp env.example .env.local
   ```

2. Edit `.env.local` and add your Supabase credentials:
   ```env
   # Supabase Configuration
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

   # Database Configuration (Supabase provides this)
   DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:5432/postgres
   ```

### 2.4 Get Database URL

1. Go to **Settings** → **Database** in your Supabase dashboard
2. Copy the **Connection string** under "Connection parameters"
3. Replace `[YOUR-PASSWORD]` with your database password
4. Add this to your `.env.local` file

## 🗃️ Step 3: Set Up Database Schema

### 3.1 Generate Prisma Client

```bash
npm run db:generate
```

### 3.2 Push Database Schema

```bash
npm run db:push
```

This will create all the necessary tables in your Supabase database.

### 3.3 Seed Database with Sample Data

```bash
npm run db:seed
```

This will populate your database with sample bond data.

## 🔐 Step 4: Configure Authentication

### 4.1 Enable Google OAuth (Optional)

1. Go to **Authentication** → **Providers** in your Supabase dashboard
2. Enable **Google** provider
3. Add your Google OAuth credentials:
   - **Client ID**: Get from [Google Cloud Console](https://console.cloud.google.com)
   - **Client Secret**: Get from Google Cloud Console
4. Add authorized redirect URLs:
   - `http://localhost:3000/auth/callback` (for development)
   - `https://your-domain.com/auth/callback` (for production)  

### 4.2 Configure Email Authentication


## 🚀 Step 5: Run the Application

```bash
npm run dev
```
1. Go to **Authentication** → **Settings** in your Supabase dashboard
2. Configure email settings:
   - **Site URL**: `http://localhost:3000` (for development)
   - **Redirect URLs**: Add your app URLs
3. Optionally configure custom SMTP for email verification

Open [http://localhost:3000](http://localhost:3000) in your browser.

## ✅ Step 6: Verify Setup

### 6.1 Test Authentication

1. Go to `/auth` page
2. Try signing up with email/password
3. Try Google OAuth (if configured)
4. Verify user appears in Supabase **Authentication** → **Users**

### 6.2 Test Trading

1. Login to the application
2. Go to `/marketplace`
3. Try buying a bond (minimum ₹5,000)
4. Check `/wallet` to see your holdings
5. Verify transactions in Supabase **Table Editor** → **transactions**

### 6.3 Test AI Recommendations

1. Go to `/discover`
2. Adjust your preferences
3. Generate AI recommendations
4. Verify recommendations are personalized

## 🔧 Troubleshooting

### Common Issues

#### 1. Database Connection Error
```
Error: connect ECONNREFUSED
```
**Solution**: Check your `DATABASE_URL` in `.env.local` and ensure Supabase project is active.

#### 2. Authentication Not Working
```
Error: Invalid API key
```
**Solution**: Verify your Supabase URL and keys in `.env.local`.

#### 3. Prisma Schema Issues
```
Error: Table doesn't exist
```
**Solution**: Run `npm run db:push` to create tables.

#### 4. Google OAuth Not Working
```
Error: redirect_uri_mismatch
```
**Solution**: Add correct redirect URLs in Google Cloud Console and Supabase.

### Reset Database

If you need to start fresh:

```bash
# Delete all data and recreate tables
npm run db:push --force-reset
npm run db:seed
```

## 📊 Database Schema Overview

The application uses the following main tables:

- **users**: User accounts and preferences
- **bonds**: Available bond instruments
- **holdings**: User's bond holdings (fractional)
- **orders**: Trading orders (buy/sell)
- **transactions**: Executed trades
- **price_history**: Bond price history
- **custody_records**: Fractional ownership records

## 🔒 Security Features

- **Row Level Security (RLS)**: Enabled on all tables
- **JWT Authentication**: Secure session management
- **Password Hashing**: Bcrypt encryption
- **Input Validation**: Zod schema validation
- **CORS Protection**: Configured for your domain

## 🚀 Production Deployment

### Environment Variables for Production

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
DATABASE_URL=your_production_database_url
NEXTAUTH_URL=https://your-domain.com
NEXTAUTH_SECRET=your_random_secret_key
```

### Build for Production

```bash
npm run build
npm start
```

## 📈 Monitoring and Analytics

### Supabase Dashboard

Monitor your application through:
- **Authentication**: User signups and sessions
- **Database**: Query performance and usage
- **Logs**: Application and database logs
- **API**: Request metrics and errors

### Key Metrics to Track

- User registrations and active sessions
- Trading volume and frequency
- AI recommendation usage
- Portfolio performance
- System performance and errors

## 🆘 Support

If you encounter issues:

1. Check the troubleshooting section above
2. Review Supabase logs in the dashboard
3. Check browser console for client-side errors
4. Verify all environment variables are set correctly

## 🎯 Next Steps

After successful setup:

1. **Customize Bond Data**: Add real bond data from market feeds
2. **Implement Real AI**: Integrate with OpenAI or other AI services
3. **Add Market Data**: Connect to real-time price feeds
4. **Enhance Security**: Implement additional security measures
5. **Scale Infrastructure**: Optimize for production traffic

## 📝 Notes

- The application includes fallback mechanisms for when Supabase is unavailable
- Mock data is used when database is empty
- All trading is simulated (no real money transactions)
- Fractional ownership is implemented at the application level
- Real-time features use Supabase's real-time subscriptions

---

**Happy Trading! 🎉**
