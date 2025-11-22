/*
  # VetAssist Biñan Database Schema

  ## Overview
  Creates the complete database structure for the VetAssist Biñan mobile application, 
  supporting veterinary services, pet management, educational resources, and administrative functions.

  ## New Tables

  ### 1. `user_profiles`
  Stores additional user information beyond Supabase auth
  - `id` (uuid, FK to auth.users) - User identifier
  - `role` (text) - User role: 'admin' or 'pet_owner'
  - `full_name` (text) - User's full name
  - `phone_number` (text) - Contact number
  - `address` (text) - Physical address
  - `created_at` (timestamptz) - Account creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 2. `pets`
  Stores pet profiles created by pet owners
  - `id` (uuid, PK) - Unique pet identifier
  - `owner_id` (uuid, FK to auth.users) - Pet owner reference
  - `name` (text) - Pet's name
  - `species` (text) - Type of animal (dog, cat, etc.)
  - `breed` (text) - Breed information
  - `age` (integer) - Age in years
  - `date_of_birth` (date) - Birth date
  - `gender` (text) - Male or Female
  - `weight` (numeric) - Weight in kg
  - `microchip_number` (text) - Microchip ID if available
  - `photo_url` (text) - Pet photo URL
  - `notes` (text) - Additional notes
  - `created_at` (timestamptz) - Record creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 3. `vaccination_records`
  Tracks vaccination history for each pet
  - `id` (uuid, PK) - Unique record identifier
  - `pet_id` (uuid, FK to pets) - Associated pet
  - `vaccine_name` (text) - Name of vaccine
  - `date_administered` (date) - Date given
  - `next_due_date` (date) - Next vaccination due date
  - `veterinarian` (text) - Administering vet name
  - `notes` (text) - Additional notes
  - `created_at` (timestamptz) - Record creation timestamp

  ### 4. `announcements`
  Stores city veterinary office announcements and updates
  - `id` (uuid, PK) - Unique announcement identifier
  - `title` (text) - Announcement title
  - `content` (text) - Full announcement text
  - `category` (text) - Type: 'vaccination', 'microchipping', 'clinic_day', 'general'
  - `event_date` (date) - Related event date (if applicable)
  - `image_url` (text) - Optional image URL
  - `priority` (text) - 'high', 'medium', 'low'
  - `published` (boolean) - Publication status
  - `created_by` (uuid, FK to auth.users) - Admin who created it
  - `created_at` (timestamptz) - Creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 5. `educational_modules`
  Stores educational content organized by category
  - `id` (uuid, PK) - Unique module identifier
  - `category` (text) - 'animal_health', 'meat_control', 'pounding'
  - `title` (text) - Module title
  - `content` (text) - Educational content
  - `image_url` (text) - Optional supporting image
  - `video_url` (text) - Optional video resource
  - `order_index` (integer) - Display order
  - `published` (boolean) - Publication status
  - `created_by` (uuid, FK to auth.users) - Admin who created it
  - `created_at` (timestamptz) - Creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 6. `ai_screening_logs`
  Logs AI-powered pet health pre-screening requests
  - `id` (uuid, PK) - Unique log identifier
  - `user_id` (uuid, FK to auth.users) - User who requested screening
  - `pet_id` (uuid, FK to pets, nullable) - Associated pet if selected
  - `input_type` (text) - 'image' or 'text'
  - `input_data` (text) - Description or image URL
  - `ai_response` (text) - AI-generated suggestions
  - `created_at` (timestamptz) - Screening timestamp

  ### 7. `reported_cases`
  Tracks user-submitted reports (stray animals, lost pets, etc.)
  - `id` (uuid, PK) - Unique case identifier
  - `reporter_id` (uuid, FK to auth.users) - User who reported
  - `case_type` (text) - 'stray_animal', 'lost_pet', 'injured_animal', 'other'
  - `description` (text) - Case details
  - `location` (text) - Location information
  - `image_url` (text) - Optional supporting image
  - `status` (text) - 'pending', 'in_progress', 'resolved'
  - `admin_notes` (text) - Admin follow-up notes
  - `created_at` (timestamptz) - Report timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ## Security
  - RLS enabled on all tables
  - Policies ensure users can only access their own data
  - Admins have broader access for management purposes
*/

-- Create user_profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'pet_owner' CHECK (role IN ('admin', 'pet_owner')),
  full_name text NOT NULL,
  phone_number text,
  address text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Create pets table
CREATE TABLE IF NOT EXISTS pets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  species text NOT NULL,
  breed text,
  age integer,
  date_of_birth date,
  gender text CHECK (gender IN ('Male', 'Female')),
  weight numeric,
  microchip_number text,
  photo_url text,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE pets ENABLE ROW LEVEL SECURITY;

-- Create vaccination_records table
CREATE TABLE IF NOT EXISTS vaccination_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  vaccine_name text NOT NULL,
  date_administered date NOT NULL,
  next_due_date date,
  veterinarian text,
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE vaccination_records ENABLE ROW LEVEL SECURITY;

-- Create announcements table
CREATE TABLE IF NOT EXISTS announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  category text NOT NULL CHECK (category IN ('vaccination', 'microchipping', 'clinic_day', 'general')),
  event_date date,
  image_url text,
  priority text DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  published boolean DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;

-- Create educational_modules table
CREATE TABLE IF NOT EXISTS educational_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('animal_health', 'meat_control', 'pounding')),
  title text NOT NULL,
  content text NOT NULL,
  image_url text,
  video_url text,
  order_index integer DEFAULT 0,
  published boolean DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE educational_modules ENABLE ROW LEVEL SECURITY;

-- Create ai_screening_logs table
CREATE TABLE IF NOT EXISTS ai_screening_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pet_id uuid REFERENCES pets(id) ON DELETE SET NULL,
  input_type text NOT NULL CHECK (input_type IN ('image', 'text')),
  input_data text NOT NULL,
  ai_response text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ai_screening_logs ENABLE ROW LEVEL SECURITY;

-- Create reported_cases table
CREATE TABLE IF NOT EXISTS reported_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  case_type text NOT NULL CHECK (case_type IN ('stray_animal', 'lost_pet', 'injured_animal', 'other')),
  description text NOT NULL,
  location text NOT NULL,
  image_url text,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'resolved')),
  admin_notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE reported_cases ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_profiles
CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- RLS Policies for pets
CREATE POLICY "Pet owners can view own pets"
  ON pets FOR SELECT
  TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "Pet owners can insert own pets"
  ON pets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Pet owners can update own pets"
  ON pets FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Pet owners can delete own pets"
  ON pets FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "Admins can view all pets"
  ON pets FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- RLS Policies for vaccination_records
CREATE POLICY "Pet owners can view own pet vaccinations"
  ON vaccination_records FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM pets
      WHERE pets.id = vaccination_records.pet_id
      AND pets.owner_id = auth.uid()
    )
  );

CREATE POLICY "Pet owners can insert own pet vaccinations"
  ON vaccination_records FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM pets
      WHERE pets.id = vaccination_records.pet_id
      AND pets.owner_id = auth.uid()
    )
  );

CREATE POLICY "Pet owners can update own pet vaccinations"
  ON vaccination_records FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM pets
      WHERE pets.id = vaccination_records.pet_id
      AND pets.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM pets
      WHERE pets.id = vaccination_records.pet_id
      AND pets.owner_id = auth.uid()
    )
  );

CREATE POLICY "Pet owners can delete own pet vaccinations"
  ON vaccination_records FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM pets
      WHERE pets.id = vaccination_records.pet_id
      AND pets.owner_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all vaccinations"
  ON vaccination_records FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- RLS Policies for announcements
CREATE POLICY "Anyone can view published announcements"
  ON announcements FOR SELECT
  TO authenticated
  USING (published = true);

CREATE POLICY "Admins can view all announcements"
  ON announcements FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can insert announcements"
  ON announcements FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update announcements"
  ON announcements FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can delete announcements"
  ON announcements FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- RLS Policies for educational_modules
CREATE POLICY "Anyone can view published modules"
  ON educational_modules FOR SELECT
  TO authenticated
  USING (published = true);

CREATE POLICY "Admins can view all modules"
  ON educational_modules FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can insert modules"
  ON educational_modules FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update modules"
  ON educational_modules FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can delete modules"
  ON educational_modules FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- RLS Policies for ai_screening_logs
CREATE POLICY "Users can view own screening logs"
  ON ai_screening_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own screening logs"
  ON ai_screening_logs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all screening logs"
  ON ai_screening_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- RLS Policies for reported_cases
CREATE POLICY "Users can view own reports"
  ON reported_cases FOR SELECT
  TO authenticated
  USING (auth.uid() = reporter_id);

CREATE POLICY "Users can insert reports"
  ON reported_cases FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Admins can view all reports"
  ON reported_cases FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update reports"
  ON reported_cases FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_pets_owner_id ON pets(owner_id);
CREATE INDEX IF NOT EXISTS idx_vaccination_records_pet_id ON vaccination_records(pet_id);
CREATE INDEX IF NOT EXISTS idx_announcements_published ON announcements(published, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_educational_modules_category ON educational_modules(category, order_index);
CREATE INDEX IF NOT EXISTS idx_ai_screening_logs_user_id ON ai_screening_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reported_cases_status ON reported_cases(status, created_at DESC);