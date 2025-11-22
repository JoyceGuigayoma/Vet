/*
  # Seed Initial Data for VetAssist Biñan

  ## Overview
  Provides sample data for testing and demonstration purposes

  ## Sample Data Created
  1. Sample educational modules for each category
  2. Sample announcements for the home feed
  
  ## Important Notes
  - This migration is idempotent and can be run multiple times
  - All sample data is marked as published for immediate visibility
*/

-- Insert sample educational modules for Animal Health
INSERT INTO educational_modules (category, title, content, order_index, published)
VALUES 
  ('animal_health', 'Understanding Common Pet Symptoms', 
   'Learn to recognize common signs of illness in your pets. Key symptoms to watch for include:\n\n• Changes in appetite or water consumption\n• Lethargy or decreased activity levels\n• Vomiting or diarrhea\n• Coughing or difficulty breathing\n• Excessive scratching or skin problems\n• Limping or difficulty moving\n\nEarly detection is crucial for successful treatment. If you notice any of these symptoms persisting for more than 24 hours, consult your veterinarian immediately.',
   1, true),
  
  ('animal_health', 'Vaccination Schedule and Importance',
   'Vaccines are essential for protecting your pets from serious diseases. Recommended vaccination schedule:\n\nPuppies/Kittens (6-16 weeks):\n• Distemper combination\n• Parvovirus\n• Rabies (at 12-16 weeks)\n\nAdult Dogs:\n• Annual distemper booster\n• Rabies every 1-3 years\n• Optional: Bordetella, Leptospirosis\n\nAdult Cats:\n• Annual FVRCP booster\n• Rabies every 1-3 years\n• Optional: Feline Leukemia\n\nAlways consult with your veterinarian to create a vaccination plan tailored to your pet''s lifestyle and risk factors.',
   2, true),
  
  ('animal_health', 'Proper Pet Nutrition',
   'Good nutrition is the foundation of pet health. Key nutritional guidelines:\n\n• Feed age-appropriate food (puppy/kitten, adult, senior)\n• Provide fresh water at all times\n• Avoid human foods that are toxic to pets (chocolate, grapes, onions)\n• Control portion sizes to prevent obesity\n• Consider your pet''s activity level and health conditions\n\nSigns of good nutrition:\n• Healthy coat and skin\n• Appropriate weight and body condition\n• Good energy levels\n• Normal stool consistency\n\nConsult your veterinarian for specific dietary recommendations based on your pet''s needs.',
   3, true)
ON CONFLICT DO NOTHING;

-- Insert sample educational modules for Meat Control
INSERT INTO educational_modules (category, title, content, order_index, published)
VALUES 
  ('meat_control', 'Understanding Meat Inspection',
   'Meat inspection is a crucial public health service that ensures the safety and quality of meat products. The inspection process includes:\n\n1. Ante-mortem inspection: Animals are examined before slaughter\n2. Post-mortem inspection: Carcasses and organs are thoroughly examined\n3. Processing inspection: Monitoring of meat processing facilities\n4. Laboratory testing: Sample testing for contaminants and diseases\n\nBiñan City Veterinary Office conducts regular inspections at local markets and meat shops to ensure compliance with food safety standards.',
   1, true),
  
  ('meat_control', 'Signs of Quality Meat',
   'Learn to identify fresh, safe meat when shopping:\n\nBeef:\n• Bright cherry-red color\n• Firm texture\n• Minimal liquid in package\n• Fresh, not sour smell\n\nPork:\n• Pink to light red color\n• Firm and slightly moist\n• No discoloration or dark spots\n\nPoultry:\n• Pinkish color, no gray or yellow tones\n• No off odors\n• Skin should be intact\n\nAlways check for:\n• Valid inspection stamps\n• Proper refrigeration\n• Clean display areas\n• Reasonable expiration dates',
   2, true),
  
  ('meat_control', 'Safe Meat Handling at Home',
   'Proper handling prevents foodborne illness:\n\nStorage:\n• Refrigerate immediately (below 40°F/4°C)\n• Store raw meat on bottom shelf to prevent drips\n• Use within 1-2 days or freeze\n\nPreparation:\n• Wash hands before and after handling\n• Use separate cutting boards for raw meat\n• Never rinse raw meat (spreads bacteria)\n• Cook to safe internal temperatures\n\nCooking Temperatures:\n• Ground meat: 160°F (71°C)\n• Pork: 145°F (63°C)\n• Poultry: 165°F (74°C)\n• Beef steaks: 145°F (63°C)',
   3, true)
ON CONFLICT DO NOTHING;

-- Insert sample educational modules for Pounding
INSERT INTO educational_modules (category, title, content, order_index, published)
VALUES 
  ('pounding', 'Understanding Animal Pounding Services',
   'Animal pounding is an essential public service that helps manage stray and abandoned animals in our community.\n\nServices provided:\n• Rescue of stray, injured, or dangerous animals\n• Temporary shelter and care\n• Medical treatment for rescued animals\n• Adoption programs for healthy animals\n• Reunification with lost pet owners\n\nThe Biñan City Veterinary Office operates the local animal pound with a focus on animal welfare and responsible pet ownership.',
   1, true),
  
  ('pounding', 'Reporting Stray or Injured Animals',
   'How to report and help stray or injured animals:\n\nWhat to Report:\n• Location and description of animal\n• Condition (injured, aggressive, sick)\n• Any identification (collar, tags)\n• Time of sighting\n\nHow to Help Safely:\n• Do not approach aggressive animals\n• Provide water from a distance if safe\n• Keep other pets away\n• Monitor until help arrives\n\nContact Information:\n• Biñan City Veterinary Office\n• Emergency hotline (check Profile section)\n• Report through this app\n\nYour reports help us respond quickly and save animals in need.',
   2, true),
  
  ('pounding', 'Lost Pet Prevention and Recovery',
   'Steps to prevent losing your pet and improve chances of recovery:\n\nPrevention:\n• Microchip your pets\n• Use ID tags with current contact information\n• Secure fencing and gates\n• Never leave pets unattended outside\n• Train pets to respond to recall commands\n\nIf Your Pet Goes Missing:\n1. Search immediately in nearby areas\n2. Contact local animal pounds and shelters\n3. Post on social media with clear photos\n4. Create and distribute flyers\n5. Report to Biñan City Veterinary Office\n6. Check with neighbors and local businesses\n\nMicrochipped pets have a much higher chance of being reunited with their owners!',
   3, true)
ON CONFLICT DO NOTHING;

-- Insert sample announcements
INSERT INTO announcements (title, content, category, priority, event_date, published)
VALUES 
  ('Free Vaccination Day - December 2025',
   'Join us for a free vaccination day for all pets in Biñan City! Bring your dogs and cats for free rabies vaccination and general health check-up.\n\nDate: December 15, 2025\nTime: 8:00 AM - 4:00 PM\nVenue: Biñan City Hall Grounds\n\nWhat to bring:\n• Your pet\n• Previous vaccination records (if available)\n• Leash or carrier\n\nFirst come, first served. Limited to 200 pets.',
   'vaccination', 'high', '2025-12-15', true),
  
  ('Microchipping Program Now Available',
   'The Biñan City Veterinary Office is now offering affordable microchipping services for all pets!\n\nMicrochipping benefits:\n• Permanent identification\n• Increases chances of recovery if lost\n• Required for pet registration\n• Painless and quick procedure\n\nFee: ₱500 per pet\nSchedule: Monday to Friday, 8:00 AM - 5:00 PM\n\nCall us to book an appointment!',
   'microchipping', 'medium', NULL, true),
  
  ('Monthly Clinic Day Schedule',
   'Our mobile veterinary clinic will visit the following barangays this month:\n\nWeek 1: Barangay San Vicente\nWeek 2: Barangay Canlalay\nWeek 3: Barangay Poblacion\nWeek 4: Barangay Biñan\n\nServices offered:\n• Basic health check-ups\n• Deworming\n• Vaccination\n• Minor treatments\n• Pet care consultation\n\nAll services at subsidized rates. See you there!',
   'clinic_day', 'medium', NULL, true),
  
  ('Animal Welfare Week Activities',
   'Celebrate Animal Welfare Week with us!\n\nActivities:\n• Educational seminars on responsible pet ownership\n• Pet adoption fair\n• Free pet grooming demos\n• Veterinary Q&A sessions\n• Kids activities and pet parade\n\nDate: October 1-7, 2025\nVenue: Various locations in Biñan City\n\nHelp us promote kindness to all animals!',
   'general', 'medium', '2025-10-01', true)
ON CONFLICT DO NOTHING;