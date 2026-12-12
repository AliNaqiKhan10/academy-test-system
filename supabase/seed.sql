-- =============================================================================
-- Seed data: the 2026-27 test session for Class 9 and Class 10.
-- Source: "test session class 9.xlsx" and "class 10 test session.xlsx".
--
-- Times, durations and marks are not in the source sheets, so every test uses
-- the agreed defaults: 16:00 (4 PM), 60 minutes, 30 marks. Edit them in the admin panel.
-- Rows with an empty syllabus in the source have no topics ("to be announced").
--
-- Safe to re-run: existing batches/phases/subjects are kept and a test is only
-- inserted when the same batch + subject + date does not exist yet.
-- =============================================================================

-- ---------- Batches ----------------------------------------------------------
insert into public.batches (name, description, sort_order) values
  ('Class 9',  'Matric Part I',  1),
  ('Class 10', 'Matric Part II', 2)
on conflict (name) do nothing;

-- ---------- Phases -----------------------------------------------------------
insert into public.phases (name, code, description, sort_order) values
  ('Phase 1',   'T1', 'Term test 1',                    1),
  ('Phase 2',   'T2', 'Term test 2',                    2),
  ('Phase 3',   'T3', 'Term test 3',                    3),
  ('Phase 4',   'T4', 'Term test 4',                    4),
  ('Phase 5',   'T5', 'Term test 5',                    5),
  ('Phase 6',   'T6', 'Term test 6',                    6),
  ('Phase 7',   'T7', 'Term test 7',                    7),
  ('Phase 8',   'T8', 'Term test 8',                    8),
  ('1st Half',  'H1', 'First half of the syllabus',     9),
  ('2nd Half',  'H2', 'Second half of the syllabus',   10),
  ('Full Book', 'FB', 'Complete syllabus revision',    11)
on conflict (name) do nothing;

-- ---------- Subjects ---------------------------------------------------------
insert into public.subjects (name, code, color, sort_order) values
  ('Mathematics',        'MATH',     '#2563eb', 1),
  ('Physics',            'PHY',      '#7c3aed', 2),
  ('Computer / Biology', 'COMP-BIO', '#059669', 3),
  ('English',            'ENG',      '#db2777', 4),
  ('Chemistry',          'CHEM',     '#ea580c', 5),
  ('Islamiat',           'ISL',      '#0d9488', 6),
  ('Pakistan Studies',   'PST',      '#16a34a', 7),
  ('Urdu',               'URD',      '#b45309', 8),
  ('Tarjama-tul-Quran',  'TQ',       '#0891b2', 9)
on conflict (name) do nothing;

-- ---------- Tests and syllabus -----------------------------------------------
do $$
declare
  r            record;
  v_test_id    uuid;
  v_phase_id   uuid;
  v_subject_id uuid;
  v_batch_id   uuid;
  v_instructions constant text :=
    'Reach the test room 10 minutes before the start time. Bring your own stationery. '
    'Mobile phones are not allowed during the test.';
begin
  for r in
    select * from (values
      -- ===================== CLASS 9 =====================
      -- Phase 1 (T1)
      ('Class 9', 'T1', 'MATH',     '2026-10-26', array['Chapter 7']),
      ('Class 9', 'T1', 'PHY',      '2026-10-27', array['Chapter 2']),
      ('Class 9', 'T1', 'COMP-BIO', '2026-10-28', array['Biology: Chapter 1']),
      ('Class 9', 'T1', 'ENG',      '2026-10-29', array['Chapter 1', 'Comprehension 1-5', 'Present tense (active)', 'Letters 1, 2', 'Active/passive 1-10 (solved)', 'Questions of play 1-2']),
      ('Class 9', 'T1', 'CHEM',     '2026-10-30', array['Chapter 1', 'Chapter 6']),
      ('Class 9', 'T1', 'ISL',      '2026-11-02', array['Baab 2']),
      ('Class 9', 'T1', 'URD',      '2026-11-03', array['حمد', 'اخلاقِ حسنہ', 'غزل نمبر 1']),
      ('Class 9', 'T1', 'TQ',       '2026-11-04', array['Surah no. 3, 4, 5 (مریم، انبیاء)']),
      -- Phase 2 (T2)
      ('Class 9', 'T2', 'MATH',     '2026-11-05', array['Chapter 9']),
      ('Class 9', 'T2', 'PHY',      '2026-11-06', array['Chapter 3']),
      ('Class 9', 'T2', 'COMP-BIO', '2026-11-07', array['Chapter 2']),
      ('Class 9', 'T2', 'ENG',      '2026-11-09', array['Chapters 2, 3', 'Comprehension 6-10', 'Past tense (active)', 'Letters 3, 4', 'Active/passive 1-10 (unsolved)', 'Questions of play 3-4']),
      ('Class 9', 'T2', 'CHEM',     '2026-11-10', array['Chapter 2', 'Chapter 9']),
      ('Class 9', 'T2', 'ISL',      '2026-11-11', array['Baab 3 (first half)', 'Baab 1']),
      ('Class 9', 'T2', 'URD',      '2026-11-12', array['اپنی مدد آپ', 'نعت', 'غزل نمبر 2', 'مکالمہ 21', 'الفاظ مترادف']),
      ('Class 9', 'T2', 'TQ',       '2026-11-13', array['Surah no. 6, 7, 8']),
      -- Phase 3 (T3)
      ('Class 9', 'T3', 'MATH',     '2026-11-14', array['Chapter 13']),
      ('Class 9', 'T3', 'PHY',      '2026-11-16', array['Chapter 4']),
      ('Class 9', 'T3', 'COMP-BIO', '2026-11-17', array['Chapter 3', 'Biology: Chapters 3, 4']),
      ('Class 9', 'T3', 'ENG',      '2026-11-18', array['Chapter 4', 'Comprehension 1-5 (unsolved)', 'Past tense (active)', 'Letters 3, 4', 'Active/passive 1-10 (unsolved)', 'Questions of play 3-4']),
      ('Class 9', 'T3', 'CHEM',     '2026-11-19', array['Chapter 3']),
      ('Class 9', 'T3', 'ISL',      '2026-11-20', array['Baab 4', 'Baab 3 (second half)']),
      ('Class 9', 'T3', 'URD',      '2026-11-21', array['کلیم اور مرزا', 'محنت کی برکات', 'غزل نمبر 3', 'مکالمہ 43', 'الفاظ متضاد']),
      ('Class 9', 'T3', 'TQ',       '2026-11-23', array['Surah no. 9, 10, 11']),
      -- Phase 4 (T4)
      ('Class 9', 'T4', 'MATH',     '2026-11-24', array['Chapter 6']),
      ('Class 9', 'T4', 'PHY',      '2026-11-25', array['Chapter 5']),
      ('Class 9', 'T4', 'COMP-BIO', '2026-11-26', array['Chapter 4', 'Biology: Chapter 5']),
      ('Class 9', 'T4', 'ENG',      '2026-11-27', array['Chapters 5, 6', 'Active/passive 10-20 (unsolved)', 'Questions of play 5-6']),
      ('Class 9', 'T4', 'CHEM',     '2026-11-30', array['Chapter 7', 'Chapter 11']),
      ('Class 9', 'T4', 'ISL',      '2026-12-01', array['Baab 5', 'Ahl-e-Bait']),
      ('Class 9', 'T4', 'URD',      '2026-12-02', array['نام دیو مالی', 'جاوید کے نام', 'غزل نمبر 4', 'مکالمہ 65', 'الفاظ مترادف']),
      ('Class 9', 'T4', 'TQ',       '2026-12-03', array['Surah no. 12, 13, 14']),
      -- Phase 5 (T5)
      ('Class 9', 'T5', 'MATH',     '2026-12-04', array['Chapter 10', 'Chapter 12']),
      ('Class 9', 'T5', 'PHY',      '2026-12-05', array['Chapter 6']),
      ('Class 9', 'T5', 'COMP-BIO', '2026-12-07', array['Chapter 5', 'Biology: Chapter 6']),
      ('Class 9', 'T5', 'ENG',      '2026-12-08', array['Chapters 6, 7', 'Comprehension: all (solved)', 'Present tense (passive)', 'Letters 7, 8', 'Active/passive: all', 'Questions of play 7-8']),
      ('Class 9', 'T5', 'CHEM',     '2026-12-09', array['Chapter 8']),
      ('Class 9', 'T5', 'ISL',      '2026-12-10', array['Baab 6: Sahaba Akram']),
      ('Class 9', 'T5', 'URD',      '2026-12-11', array['آرام و سکون', 'پیامِ لطیف', 'مکالمہ 1-6', 'الفاظ متضاد']),
      ('Class 9', 'T5', 'TQ',       '2026-12-12', array['Surah no. 15, 16, 17']),
      -- Phase 6 (T6)
      ('Class 9', 'T6', 'MATH',     '2026-12-14', '{}'::text[]),
      ('Class 9', 'T6', 'PHY',      '2026-12-15', array['Chapter 7', 'Chapter 9']),
      ('Class 9', 'T6', 'COMP-BIO', '2026-12-16', array['Chapter 6', 'Biology: Chapters 7, 8']),
      ('Class 9', 'T6', 'ENG',      '2026-12-17', array['Chapter 8', 'Comprehension: all (unsolved)', 'Past tense (passive)', 'Letters 9, 10', 'Active/passive: all', 'Questions of play 9-10']),
      ('Class 9', 'T6', 'CHEM',     '2026-12-18', array['Chapter 10']),
      ('Class 9', 'T6', 'ISL',      '2026-12-19', array['Baab 6: Sahabiyat', 'Sufiya Karam']),
      ('Class 9', 'T6', 'URD',      '2026-12-21', array['کتبہ', 'ابتدائی حساب', 'کرکٹ اور مشاعرہ', 'محاورے 1-40', 'الفاظ مترادف']),
      ('Class 9', 'T6', 'TQ',       '2026-12-22', array['Surah no. 18, 19, 20, 21']),
      -- Phase 7 (T7)
      ('Class 9', 'T7', 'MATH',     '2026-12-23', '{}'::text[]),
      ('Class 9', 'T7', 'PHY',      '2026-12-24', array['Chapter 8']),
      ('Class 9', 'T7', 'COMP-BIO', '2026-12-28', array['Chapter 7', 'Biology: Chapter 9']),
      ('Class 9', 'T7', 'ENG',      '2026-12-29', array['Chapter 9', 'Comprehension: all', 'Future tense (passive)', 'Letters 11, 12', 'Active/passive: all', 'Questions of play 11-12']),
      ('Class 9', 'T7', 'CHEM',     '2026-12-30', array['Chapter 4']),
      ('Class 9', 'T7', 'ISL',      '2026-12-31', array['Baab 7', 'Ulama-o-Mufakireen']),
      ('Class 9', 'T7', 'URD',      '2027-01-01', array['لڑی میں پروئے ہوئے منظر', 'بھیڑیا', 'محاورے مکمل', 'درخواست 31', 'الفاظ مترادف', 'الفاظ متضاد']),
      ('Class 9', 'T7', 'TQ',       '2027-01-02', array['First 8 surahs']),
      -- Phase 8 (T8)
      ('Class 9', 'T8', 'MATH',     '2027-01-04', '{}'::text[]),
      ('Class 9', 'T8', 'PHY',      '2027-01-05', array['Chapter 1']),
      ('Class 9', 'T8', 'COMP-BIO', '2027-01-06', array['Chapters 8, 9', 'Biology: Chapters 10, 11']),
      ('Class 9', 'T8', 'ENG',      '2027-01-07', array['Chapters 13, 14', 'Active/passive: all', 'Questions of play 13-14']),
      ('Class 9', 'T8', 'CHEM',     '2027-01-08', array['Chapter 5']),
      ('Class 9', 'T8', 'ISL',      '2027-01-09', array['Baab with the worst marks']),
      ('Class 9', 'T8', 'URD',      '2027-01-11', array['نظم 1-6', 'درخواست 1-6', 'مکالمہ 1-6', 'محاورے مکمل', 'الفاظ متضاد', 'الفاظ مترادف']),
      ('Class 9', 'T8', 'TQ',       '2027-01-12', array['Last 8 surahs']),
      -- 1st Half
      ('Class 9', 'H1', 'MATH',     '2027-01-14', '{}'::text[]),
      ('Class 9', 'H1', 'PHY',      '2027-01-16', '{}'::text[]),
      ('Class 9', 'H1', 'COMP-BIO', '2027-01-18', array['Biology: Chapters 1-6']),
      ('Class 9', 'H1', 'ENG',      '2027-01-19', array['Chapters 1-5', 'Comprehension: all (solved)', 'All active tenses', 'Letters 1-8', 'Active/passive: all', 'Play questions 1-7']),
      ('Class 9', 'H1', 'CHEM',     '2027-01-21', '{}'::text[]),
      ('Class 9', 'H1', 'ISL',      '2027-01-23', array['Baab 1-4']),
      ('Class 9', 'H1', 'URD',      '2027-01-25', array['سبق 1-5', 'نظم 1-3', 'غزل 21', 'مکالمے مکمل', 'محاورے مکمل', 'الفاظ متضاد', 'الفاظ مترادف']),
      ('Class 9', 'H1', 'TQ',       '2027-01-26', array['First 8 surahs']),
      -- 2nd Half
      ('Class 9', 'H2', 'MATH',     '2027-01-28', '{}'::text[]),
      ('Class 9', 'H2', 'TQ',       '2027-01-29', array['Last 8 surahs']),
      ('Class 9', 'H2', 'ISL',      '2027-02-01', array['Baab 5-7']),
      ('Class 9', 'H2', 'COMP-BIO', '2027-02-03', array['Biology: Chapters 7-11']),
      ('Class 9', 'H2', 'ENG',      '2027-02-04', array['Chapters 6-10', 'Comprehension: all (unsolved)', 'All active tenses', 'Letters 9-16', 'Active/passive: all', 'Play questions 8-15']),
      ('Class 9', 'H2', 'CHEM',     '2027-02-06', '{}'::text[]),
      ('Class 9', 'H2', 'PHY',      '2027-02-08', '{}'::text[]),
      ('Class 9', 'H2', 'URD',      '2027-02-09', array['سبق 6-9', 'نظم 4-6', 'غزل 3-4', 'درخواست مکمل', 'محاورے مکمل', 'الفاظ متضاد', 'الفاظ مترادف']),
      -- Full Book
      ('Class 9', 'FB', 'MATH',     '2027-02-11', array['Full book']),
      ('Class 9', 'FB', 'PHY',      '2027-02-13', array['Full book']),
      ('Class 9', 'FB', 'COMP-BIO', '2027-02-15', array['Full book']),
      ('Class 9', 'FB', 'ENG',      '2027-02-17', array['Full book']),
      ('Class 9', 'FB', 'CHEM',     '2027-02-19', array['Full book']),
      ('Class 9', 'FB', 'ISL',      '2027-02-22', array['Full book']),
      ('Class 9', 'FB', 'URD',      '2027-02-24', array['Full book']),
      ('Class 9', 'FB', 'TQ',       '2027-02-26', array['Full book']),

      -- ===================== CLASS 10 =====================
      -- Phase 1 (T1)
      ('Class 10', 'T1', 'MATH',     '2026-10-26', array['Chapter 12']),
      ('Class 10', 'T1', 'PHY',      '2026-10-27', array['Chapter 16 (Electricity)']),
      ('Class 10', 'T1', 'COMP-BIO', '2026-10-28', array['Biology: Chapters 1, 2']),
      ('Class 10', 'T1', 'ENG',      '2026-10-29', array['Chapters 1, 2', 'Narrative ex. 1, 2', 'Pair of words 1-20', 'Essays: Quaid-e-Azam, My Ambition', 'Translation passages 20-25']),
      ('Class 10', 'T1', 'CHEM',     '2026-10-30', array['Chapter 22']),
      ('Class 10', 'T1', 'PST',      '2026-11-02', array['Chapter 4 (complete)']),
      ('Class 10', 'T1', 'URD',      '2026-11-03', array['حمد', 'اخلاقِ نبوی', 'غزل نمبر 1']),
      ('Class 10', 'T1', 'TQ',       '2026-11-04', array['Surah 1, 2']),
      -- Phase 2 (T2)
      ('Class 10', 'T2', 'MATH',     '2026-11-05', '{}'::text[]),
      ('Class 10', 'T2', 'PHY',      '2026-11-06', array['Chapters 12, 13 (Waves & Sound)']),
      ('Class 10', 'T2', 'COMP-BIO', '2026-11-07', array['Chapters 5, 6', 'Biology: Chapter 3']),
      ('Class 10', 'T2', 'ENG',      '2026-11-09', array['Chapters 3, 4', 'Pair of words 20-40', 'Translation passages 26-30', 'Essays: True Muslim, Life in a Big City', 'Narration ex. 3']),
      ('Class 10', 'T2', 'CHEM',     '2026-11-10', array['Chapter 23']),
      ('Class 10', 'T2', 'PST',      '2026-11-11', array['Chapter 1 (complete)']),
      ('Class 10', 'T2', 'URD',      '2026-11-12', '{}'::text[]),
      ('Class 10', 'T2', 'TQ',       '2026-11-13', '{}'::text[]),
      -- Phase 3 (T3)
      ('Class 10', 'T3', 'MATH',     '2026-11-14', '{}'::text[]),
      ('Class 10', 'T3', 'PHY',      '2026-11-16', array['Chapters 17, 18 (Electromagnetism, EM Induction and EM Waves)']),
      ('Class 10', 'T3', 'COMP-BIO', '2026-11-17', array['Chapters 7, 8', 'Biology: Chapters 4, 8']),
      ('Class 10', 'T3', 'ENG',      '2026-11-18', array['Chapter 5', 'Pair of words 40-60', 'Narration ex. 4', 'Passages 31-35', 'Essays: A Village Life, A Visit to a Hill Station']),
      ('Class 10', 'T3', 'CHEM',     '2026-11-19', array['Chapter 25']),
      ('Class 10', 'T3', 'PST',      '2026-11-20', array['Chapter 5 (complete)']),
      ('Class 10', 'T3', 'URD',      '2026-11-21', array['کفارہ', 'سویرے جو کل آنکھ میری کھلی', 'علامہ اقبال', 'مضمون: محسنِ انسانیت']),
      ('Class 10', 'T3', 'TQ',       '2026-11-23', array['Surah 5, 6']),
      -- Phase 4 (T4)
      ('Class 10', 'T4', 'MATH',     '2026-11-24', '{}'::text[]),
      ('Class 10', 'T4', 'PHY',      '2026-11-25', array['Chapters 15, 21 (Electrostatics, Space and Environment)']),
      ('Class 10', 'T4', 'COMP-BIO', '2026-11-26', array['Chapters 3, 4', 'Biology: Chapter 5']),
      ('Class 10', 'T4', 'ENG',      '2026-11-27', array['Chapter 6', 'Passages 36-40', 'Narration ex. 4', 'Pair of words 61-78', 'Essays: Last Day at School, Sports and Games, Courtesy']),
      ('Class 10', 'T4', 'CHEM',     '2026-11-30', array['Chapter 14']),
      ('Class 10', 'T4', 'PST',      '2026-12-01', array['Chapter 2']),
      ('Class 10', 'T4', 'URD',      '2026-12-02', array['دوستی کا پھل', 'نظم: آدمی نامہ', 'غزل نمبر 2', 'مضمون: تعلیمِ نسواں', 'وقت کی پابندی']),
      ('Class 10', 'T4', 'TQ',       '2026-12-03', array['Surah 7, 8']),
      -- Phase 5 (T5)
      ('Class 10', 'T5', 'MATH',     '2026-12-04', '{}'::text[]),
      ('Class 10', 'T5', 'PHY',      '2026-12-05', array['Chapters 14, 19 (Light & Electronics)']),
      ('Class 10', 'T5', 'COMP-BIO', '2026-12-07', array['Chapters 1, 3', 'Biology: Chapter 9']),
      ('Class 10', 'T5', 'ENG',      '2026-12-08', array['Chapter 7', 'Narration ex. 5', 'Pair of words: all', 'Passages 1-5', 'Essays: My House, Health, Libraries']),
      ('Class 10', 'T5', 'CHEM',     '2026-12-09', array['Chapter 15']),
      ('Class 10', 'T5', 'PST',      '2026-12-10', array['Chapter 6']),
      ('Class 10', 'T5', 'URD',      '2026-12-11', array['میرا گاؤں', 'تفہیمِ عبارت 51', 'مضمون: یومِ آزادی', 'انفارمیشن ٹیکنالوجی', 'دہشت گردی']),
      ('Class 10', 'T5', 'TQ',       '2026-12-12', array['Surah 9, 10']),
      -- Phase 6 (T6)
      ('Class 10', 'T6', 'MATH',     '2026-12-14', '{}'::text[]),
      ('Class 10', 'T6', 'PHY',      '2026-12-15', array['Chapter 20 (Atomic and Nuclear Physics)']),
      ('Class 10', 'T6', 'COMP-BIO', '2026-12-16', array['Chapters 2, 7', 'Biology: Chapter 7']),
      ('Class 10', 'T6', 'ENG',      '2026-12-17', array['Chapter 8', 'Narrative ex. 6', 'Pair of words: all', 'Passages 6-10', 'Essays: A Rainy Day, A Scene at a Railway Station']),
      ('Class 10', 'T6', 'CHEM',     '2026-12-18', array['Chapter 20 (long questions)', 'Chapter 18 (short questions)']),
      ('Class 10', 'T6', 'PST',      '2026-12-19', array['Chapter 3']),
      ('Class 10', 'T6', 'URD',      '2026-12-21', array['بابل کے کھنڈر', 'نمودِ صبح', 'غزل نمبر 3', 'عبارت 6 (حل شدہ)', 'عبارت 1-3 (غیر حل شدہ)']),
      ('Class 10', 'T6', 'TQ',       '2026-12-22', array['Surah 11, 12']),
      -- Phase 7 (T7)
      ('Class 10', 'T7', 'MATH',     '2026-12-23', '{}'::text[]),
      ('Class 10', 'T7', 'PHY',      '2026-12-24', array['Chapter 10 (Thermal)']),
      ('Class 10', 'T7', 'COMP-BIO', '2026-12-28', array['Chapters 3, 6', 'Biology: Chapter 10']),
      ('Class 10', 'T7', 'ENG',      '2026-12-29', array['Chapter 9', 'Narrative: all', 'Passages 11-15', 'Pair of words: all', 'Essays: My Best Friend, A Last Day at School, True Muslim, Courtesy']),
      ('Class 10', 'T7', 'CHEM',     '2026-12-30', array['Chapters 16, 17, 24 (short questions and MCQs only)']),
      ('Class 10', 'T7', 'PST',      '2026-12-31', array['Chapter 7']),
      ('Class 10', 'T7', 'URD',      '2027-01-01', array['اولڈ ہوم', 'کچھ ذریعۂ تعلیم کے باب میں', 'غزل نمبر 4', 'عبارت 4-6 (غیر حل شدہ)']),
      ('Class 10', 'T7', 'TQ',       '2027-01-02', array['Surah 13, 14']),
      -- Phase 8 (T8)
      ('Class 10', 'T8', 'MATH',     '2027-01-04', '{}'::text[]),
      ('Class 10', 'T8', 'PHY',      '2027-01-05', array['Chapter 11 (Transfer of Thermal Energy)']),
      ('Class 10', 'T8', 'COMP-BIO', '2027-01-06', array['Chapters 5, 8', 'Biology: Chapter 6']),
      ('Class 10', 'T8', 'ENG',      '2027-01-07', array['Chapter 10', 'Passages 16-20', 'Narration: all', 'Pair of words: all', 'Essays: A Visit to a Hill Station, Quaid-e-Azam, A Hockey Match']),
      ('Class 10', 'T8', 'CHEM',     '2027-01-08', array['Chapter 19', 'Chapter 21', 'Chapter 26']),
      ('Class 10', 'T8', 'PST',      '2027-01-09', array['Chapter with the lowest marks']),
      ('Class 10', 'T8', 'URD',      '2027-01-11', array['نظم: خطاب بہ جوانانِ اسلام', 'وغیرہ', 'مضمون: all']),
      ('Class 10', 'T8', 'TQ',       '2027-01-12', array['Surah 15']),
      -- 1st Half
      ('Class 10', 'H1', 'MATH',     '2027-01-14', '{}'::text[]),
      ('Class 10', 'H1', 'PHY',      '2027-01-16', array['First 6 chapters']),
      ('Class 10', 'H1', 'COMP-BIO', '2027-01-18', array['Biology: first 5 chapters']),
      ('Class 10', 'H1', 'ENG',      '2027-01-19', array['Chapters 1-5', 'Pair of words 1-40', 'Essays 1-8', 'Passages 1-20', 'Narrative: all']),
      ('Class 10', 'H1', 'CHEM',     '2027-01-21', '{}'::text[]),
      ('Class 10', 'H1', 'PST',      '2027-01-23', array['Chapters 1, 2, 3, 8']),
      ('Class 10', 'H1', 'URD',      '2027-01-25', array['First 5 chapters', '3 nazams', '2 ghazals', 'تفہیمِ عبارت: all', 'مضمون: all']),
      ('Class 10', 'H1', 'TQ',       '2027-01-26', array['First 8 chapters']),
      -- 2nd Half
      ('Class 10', 'H2', 'MATH',     '2027-01-28', '{}'::text[]),
      ('Class 10', 'H2', 'TQ',       '2027-01-29', array['Last 7 chapters']),
      ('Class 10', 'H2', 'PST',      '2027-02-01', array['Chapters 4, 5, 6, 8']),
      ('Class 10', 'H2', 'COMP-BIO', '2027-02-03', array['Biology: last 5 chapters']),
      ('Class 10', 'H2', 'ENG',      '2027-02-04', array['Chapters 6-10', 'Pair of words 40-78', 'Essays 9-16', 'Passages 20-40', 'Narrative: all']),
      ('Class 10', 'H2', 'CHEM',     '2027-02-06', '{}'::text[]),
      ('Class 10', 'H2', 'PHY',      '2027-02-08', array['Last 6 chapters']),
      ('Class 10', 'H2', 'URD',      '2027-02-09', array['Last 5 chapters', '3 nazams', '2 ghazals', 'All abart and essays']),
      -- Full Book
      ('Class 10', 'FB', 'MATH',     '2027-02-11', array['Full book']),
      ('Class 10', 'FB', 'PHY',      '2027-02-13', array['Full book']),
      ('Class 10', 'FB', 'COMP-BIO', '2027-02-15', array['Full book']),
      ('Class 10', 'FB', 'ENG',      '2027-02-17', array['Full book']),
      ('Class 10', 'FB', 'CHEM',     '2027-02-19', array['Full book']),
      ('Class 10', 'FB', 'ISL',      '2027-02-22', array['Full book']),
      ('Class 10', 'FB', 'URD',      '2027-02-24', array['Full book']),
      ('Class 10', 'FB', 'TQ',       '2027-02-26', array['Full book'])
    ) as v(batch_name, phase_code, subject_code, test_date, topics)
  loop
    select id into v_batch_id   from public.batches  where name = r.batch_name;
    select id into v_phase_id   from public.phases   where code = r.phase_code   order by sort_order limit 1;
    select id into v_subject_id from public.subjects where code = r.subject_code order by sort_order limit 1;

    if v_batch_id is null or v_phase_id is null or v_subject_id is null then
      raise exception 'Seed lookup failed for % / % / %', r.batch_name, r.phase_code, r.subject_code;
    end if;

    if exists (
      select 1 from public.tests t
      where t.batch_id = v_batch_id and t.subject_id = v_subject_id and t.test_date = r.test_date::date
    ) then
      continue;
    end if;

    insert into public.tests
      (phase_id, subject_id, batch_id, test_date, start_time, duration_minutes, total_marks, instructions)
    values
      (v_phase_id, v_subject_id, v_batch_id, r.test_date::date, '16:00', 60, 30, v_instructions)
    returning id into v_test_id;

    insert into public.syllabus_topics (test_id, title, sort_order)
    select v_test_id, topic, ord::int
    from unnest(r.topics) with ordinality as u(topic, ord);
  end loop;
end $$;
