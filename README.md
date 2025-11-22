# VetAssist Biñan

A Mobile Information System for Veterinary and Pet Care Education

## Overview

VetAssist Biñan is a comprehensive mobile application designed for the Biñan City Veterinary Office and local pet owners to promote animal welfare, improve veterinary communication, and provide accessible educational resources.

## Features

### For Pet Owners

- **User Authentication**: Secure sign-up and sign-in system
- **Home/Announcements**: View essential updates about vaccination schedules, microchipping events, and clinic days
- **Pet Management**: Record and manage pet profiles including name, breed, age, and vaccination history
- **Educational Modules**: Access organized educational content in three categories:
  - Animal Health: Common symptoms, conditions, and proper care
  - Meat Control: Meat inspection, quality assurance, and food safety
  - Pounding: Stray animal rescue, lost pet reporting, and shelter information
- **AI Pre-Screening Tool**: Analyze pet symptoms and receive educational health suggestions (not for diagnosis)
- **Profile Management**: Update personal information and view account details

### For Administrators

- **Content Management**: Create and publish announcements
- **Educational Content**: Create and manage educational modules
- **Case Monitoring**: Review reported cases and user feedback
- **User Management**: View all system users and their activities

## Technology Stack

- **Framework**: React Native with Expo
- **Navigation**: Expo Router (file-based routing)
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **Language**: TypeScript
- **Styling**: React Native StyleSheet

## Database Schema

The application uses Supabase with the following main tables:

- `user_profiles`: Extended user information beyond auth
- `pets`: Pet profiles with details and medical history
- `vaccination_records`: Vaccination history for each pet
- `announcements`: City veterinary office announcements
- `educational_modules`: Educational content organized by category
- `ai_screening_logs`: Logs of AI pre-screening requests
- `reported_cases`: User-submitted reports about stray animals, etc.

All tables implement Row Level Security (RLS) policies to ensure data privacy and security.

## Getting Started

### Prerequisites

- Node.js 18+ installed
- Expo CLI
- Supabase account (already configured)

### Installation

1. Install dependencies:
```bash
npm install
```

2. Environment variables are already configured in `.env`

3. Start the development server:
```bash
npm run dev
```

### Building

To build for web:
```bash
npm run build:web
```

To check types:
```bash
npm run typecheck
```

## Project Structure

```
/app
  /auth              # Authentication screens
  /(tabs)            # Main app tabs
    index.tsx        # Home/Announcements
    my-pets.tsx      # Pet management
    education.tsx    # Educational modules
    ai-screening.tsx # AI health screening
    profile.tsx      # User profile & admin tools
/components          # Reusable components
/contexts           # React contexts (AuthContext)
/lib                # Supabase client and types
/hooks              # Custom React hooks
```

## AI Pre-Screening Tool

The AI pre-screening tool provides **educational information only** and is **NOT a substitute for professional veterinary diagnosis**. It analyzes text descriptions of symptoms and provides:

- General health recommendations
- Warning signs to watch for
- When to seek veterinary care
- Educational information about common conditions

**Important**: Always consult with a licensed veterinarian for proper diagnosis and treatment.

## Security Features

- Email/password authentication via Supabase Auth
- Row Level Security (RLS) on all database tables
- User data isolation (users can only access their own data)
- Admin-only access for content management
- Secure session management

## Admin Features

Administrators can:

1. Create announcements with categories:
   - Vaccination events
   - Microchipping programs
   - Clinic days
   - General announcements

2. Create educational modules for:
   - Animal Health
   - Meat Control
   - Pounding/Rescue services

3. Set priority levels for announcements
4. Manage publication status of content

## Default Test Data

The application includes sample data for testing:

- Educational modules for all three categories
- Sample announcements about various events
- All content is published and immediately visible

## Support

For support or questions about the VetAssist Biñan application, contact the Biñan City Veterinary Office.

## Version

Current Version: 1.0.0

## License

© 2025 Biñan City Veterinary Office. All rights reserved.
