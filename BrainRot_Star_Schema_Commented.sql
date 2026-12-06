
-- Drop old tables
DROP TABLE IF EXISTS dbo.Stg_BrainRot;
DROP TABLE IF EXISTS dbo.Fact_Platform_Usage;
DROP TABLE IF EXISTS dbo.Fact_Screen_Time;
DROP TABLE IF EXISTS dbo.Fact_Digital_Behavior;
DROP TABLE IF EXISTS dbo.Fact_BRS14;
DROP TABLE IF EXISTS dbo.Fact_Cognitive_Performance;
DROP TABLE IF EXISTS dbo.Fact_Academic;
DROP TABLE IF EXISTS dbo.Fact_Wellbeing;
DROP TABLE IF EXISTS dbo.Fact_Lifestyle;
DROP TABLE IF EXISTS dbo.Dim_Participant;
DROP TABLE IF EXISTS dbo.Dim_Gender;
DROP TABLE IF EXISTS dbo.Dim_Age;
DROP TABLE IF EXISTS dbo.Dim_Geography;
DROP TABLE IF EXISTS dbo.Dim_Education;
DROP TABLE IF EXISTS dbo.Dim_Socioeconomic;
DROP TABLE IF EXISTS dbo.Dim_Device;
DROP TABLE IF EXISTS dbo.Dim_Platform;
GO

-- Dimensions
SELECT ISNULL(CAST(ROW_NUMBER() OVER (ORDER BY Gender) AS INT), 0) AS Gender_Key,
       Gender
INTO dbo.Dim_Gender
FROM (SELECT DISTINCT Gender FROM dbo.BrainRot_Cleaned) d;
GO

-- Age group + generation
SELECT ISNULL(CAST(ROW_NUMBER() OVER (ORDER BY Age_Group) AS INT), 0) AS Age_Key,
       Age_Group,
       Generation
INTO dbo.Dim_Age
FROM (
    SELECT DISTINCT
        CASE WHEN Age BETWEEN 13 AND 15 THEN '13-15'
             WHEN Age BETWEEN 16 AND 18 THEN '16-18'
             WHEN Age BETWEEN 19 AND 21 THEN '19-21'
             ELSE '22-24' END AS Age_Group,
        CASE WHEN Age <= 13 THEN 'Gen Alpha' ELSE 'Gen Z' END AS Generation
    FROM dbo.BrainRot_Cleaned
) d;
GO

SELECT ISNULL(CAST(ROW_NUMBER() OVER (ORDER BY Country, Residence_Type) AS INT), 0) AS Geography_Key,
       Country, Region, Residence_Type
INTO dbo.Dim_Geography
FROM (SELECT DISTINCT Country, Region, Residence_Type FROM dbo.BrainRot_Cleaned) d;
GO

SELECT ISNULL(CAST(ROW_NUMBER() OVER (ORDER BY Education_Level, Academic_Discipline, University_or_School_Type) AS INT), 0) AS Education_Key,
       Education_Level, Academic_Discipline, University_or_School_Type
INTO dbo.Dim_Education
FROM (SELECT DISTINCT Education_Level, Academic_Discipline, University_or_School_Type FROM dbo.BrainRot_Cleaned) d;
GO

-- Status_Order: 1 = Low ... 5 = High
SELECT ISNULL(CAST(ROW_NUMBER() OVER (ORDER BY Status_Order, Family_Affluence) AS INT), 0) AS Socioeconomic_Key,
       Socioeconomic_Status, Status_Order, Family_Affluence
INTO dbo.Dim_Socioeconomic
FROM (
    SELECT DISTINCT
        Socioeconomic_Status,
        CASE Socioeconomic_Status
            WHEN 'Low' THEN 1
            WHEN 'Lower-Middle' THEN 2
            WHEN 'Middle' THEN 3
            WHEN 'Upper-Middle' THEN 4
            WHEN 'High' THEN 5
        END AS Status_Order,
        Family_Affluence
    FROM dbo.BrainRot_Cleaned
) d;
GO

SELECT ISNULL(CAST(ROW_NUMBER() OVER (ORDER BY Household_Device_Availability, Primary_Device, Internet_Access_Type) AS INT), 0) AS Device_Key,
       Household_Device_Availability, Primary_Device, Internet_Access_Type
INTO dbo.Dim_Device
FROM (SELECT DISTINCT Household_Device_Availability, Primary_Device, Internet_Access_Type FROM dbo.BrainRot_Cleaned) d;
GO

-- Platform list
SELECT ISNULL(CAST(Platform_Key AS INT), 0) AS Platform_Key,
       Platform_Name,
       Platform_Category
INTO dbo.Dim_Platform
FROM (VALUES
    (1, 'TikTok',         'Short-Form Video'),
    (2, 'Instagram',      'Social Network'),
    (3, 'YouTube',        'Video Streaming'),
    (4, 'YouTube Shorts', 'Short-Form Video'),
    (5, 'Facebook',       'Social Network'),
    (6, 'Snapchat',       'Messaging / Social'),
    (7, 'X',              'Microblogging'),
    (8, 'Other',          'Other')
) v(Platform_Key, Platform_Name, Platform_Category);
GO

-- Participant hub table
SELECT ISNULL(CAST(ROW_NUMBER() OVER (ORDER BY s.Participant_ID) AS INT), 0) AS Participant_Key,
       s.Participant_ID,
       g.Gender_Key,
       a.Age_Key,
       geo.Geography_Key,
       ed.Education_Key,
       se.Socioeconomic_Key,
       dv.Device_Key
INTO dbo.Dim_Participant
FROM dbo.BrainRot_Cleaned s
JOIN dbo.Dim_Gender g ON g.Gender = s.Gender
JOIN dbo.Dim_Age a
    ON a.Age_Group = CASE WHEN s.Age BETWEEN 13 AND 15 THEN '13-15'
                          WHEN s.Age BETWEEN 16 AND 18 THEN '16-18'
                          WHEN s.Age BETWEEN 19 AND 21 THEN '19-21'
                          ELSE '22-24' END
   AND a.Generation = CASE WHEN s.Age <= 13 THEN 'Gen Alpha' ELSE 'Gen Z' END
JOIN dbo.Dim_Geography geo
    ON geo.Country = s.Country
   AND geo.Region = s.Region
   AND geo.Residence_Type = s.Residence_Type
JOIN dbo.Dim_Education ed
    ON ed.Education_Level = s.Education_Level
   AND ed.Academic_Discipline = s.Academic_Discipline
   AND ed.University_or_School_Type = s.University_or_School_Type
JOIN dbo.Dim_Socioeconomic se
    ON se.Socioeconomic_Status = s.Socioeconomic_Status
   AND se.Family_Affluence = s.Family_Affluence
JOIN dbo.Dim_Device dv
    ON dv.Household_Device_Availability = s.Household_Device_Availability
   AND dv.Primary_Device = s.Primary_Device
   AND dv.Internet_Access_Type = s.Internet_Access_Type;
GO

-- Fact tables
SELECT p.Participant_Key,
       s.Doomscrolling,
       s.Digital_Dependency,
       s.Platform_Diversity,
       s.Short_Video_Platform_Usage,
       s.Content_Recommendation_Exposure,
       s.Algorithmic_Content_Engagement,
       s.Notification_Response_Habit,
       s.Content_Creation_Frequency,
       s.Zombie_Scrolling,
       s.Binge_Scrolling,
       s.Compulsive_Social_Media_Use,
       s.Fear_Of_Missing_Out,
       s.Nomophobia,
       s.Loss_Of_Time_Awareness,
       s.Difficulty_Disconnecting,
       s.Failed_Screen_Time_Reduction,
       s.Social_Media_Withdrawal,
       s.Digital_Procrastination,
       s.Content_Overconsumption,
       s.Automatic_Phone_Checking,
       s.Emotional_Trigger_Usage,
       s.Multitasking_Frequency,
       s.Background_Digital_Stimulation,
       s.Infinite_Scrolling_Frequency,
       s.Bedtime_Phone_Use,
       CAST(s.Platform_Sum_Conflict AS BIT) AS Platform_Sum_Conflict
INTO dbo.Fact_Digital_Behavior
FROM dbo.BrainRot_Cleaned s
JOIN dbo.Dim_Participant p ON p.Participant_ID = s.Participant_ID;
GO

SELECT p.Participant_Key,
       s.BRS14_Total_Score,
       s.BRS14_AD1, s.BRS14_AD2, s.BRS14_AD3, s.BRS14_AD4, s.BRS14_AD5, s.BRS14_AD6,
       s.BRS14_DC1, s.BRS14_DC2, s.BRS14_DC3, s.BRS14_DC4, s.BRS14_DC5,
       s.BRS14_CD1, s.BRS14_CD2, s.BRS14_CD3,
       s.Attention_Dysregulation_Score,
       s.Digital_Compulsivity_Score,
       s.Cognitive_Dependency_Score
INTO dbo.Fact_BRS14
FROM dbo.BrainRot_Cleaned s
JOIN dbo.Dim_Participant p ON p.Participant_ID = s.Participant_ID;
GO

SELECT p.Participant_Key,
       s.Attention_Control_Score,
       s.Working_Memory_Score,
       s.Inhibitory_Control_Score,
       s.Cognitive_Flexibility_Score,
       s.Sustained_Attention_Score
INTO dbo.Fact_Cognitive_Performance
FROM dbo.BrainRot_Cleaned s
JOIN dbo.Dim_Participant p ON p.Participant_ID = s.Participant_ID;
GO

SELECT p.Participant_Key,
       s.GPA,
       s.Classroom_Engagement,
       s.Academic_Procrastination,
       s.Study_Focus_Difficulty,
       s.Perceived_Grade_Decline,
       CAST(s.GPA_Outlier AS BIT) AS GPA_Outlier
INTO dbo.Fact_Academic
FROM dbo.BrainRot_Cleaned s
JOIN dbo.Dim_Participant p ON p.Participant_ID = s.Participant_ID;
GO

SELECT p.Participant_Key,
       s.Anxiety_Symptoms,
       s.Life_Satisfaction,
       s.Stress_Level,
       s.Depressive_Symptoms,
       s.Loneliness,
       s.Self_Esteem,
       s.Body_Image_Satisfaction,
       s.Social_Comparison_Tendency,
       s.Fear_of_Negative_Evaluation,
       s.Mindfulness
INTO dbo.Fact_Wellbeing
FROM dbo.BrainRot_Cleaned s
JOIN dbo.Dim_Participant p ON p.Participant_ID = s.Participant_ID;
GO

-- Convert TIME columns to hours
SELECT p.Participant_Key,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Average_Sleep_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Average_Sleep_Hours,
       DATEDIFF(MINUTE, '00:00', CAST(s.Deep_Work_Minutes_Per_Day AS TIME)) AS Deep_Work_Minutes_Per_Day,
       s.Sleep_Quality,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Physical_Activity_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Physical_Activity_Hours,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Offline_Social_Interaction_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Offline_Social_Interaction_Hours,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Longform_Reading_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Longform_Reading_Hours
INTO dbo.Fact_Lifestyle
FROM dbo.BrainRot_Cleaned s
JOIN dbo.Dim_Participant p ON p.Participant_ID = s.Participant_ID;
GO

SELECT p.Participant_Key,
       mp.Platform_Key AS Most_Used_Platform_Key,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Daily_Screen_Time_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Daily_Screen_Time_Hours,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Social_Media_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Social_Media_Hours,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Short_Form_Video_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Short_Form_Video_Hours,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Gaming_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Gaming_Hours,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Educational_Content_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Educational_Content_Hours,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Entertainment_Content_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Entertainment_Content_Hours,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Other_Screen_Time_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Other_Screen_Time_Hours,
       s.Average_Video_Duration_Seconds,
       s.Daily_Videos_Viewed,
       s.Daily_App_Open_Count,
       s.Daily_Notifications,
       s.Phone_Checking_Frequency,
       s.Nighttime_Phone_Usage,
       s.Morning_Phone_Usage,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Weekend_Screen_Time AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Weekend_Screen_Time,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Weekday_Screen_Time AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Weekday_Screen_Time,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(s.Unplanned_Screen_Time_Hours AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Unplanned_Screen_Time_Hours
INTO dbo.Fact_Screen_Time
FROM dbo.BrainRot_Cleaned s
JOIN dbo.Dim_Participant p ON p.Participant_ID = s.Participant_ID
JOIN dbo.Dim_Platform mp ON mp.Platform_Name = s.Most_Used_Platform;
GO

-- Unpivot platform hours (8 rows per participant)
SELECT p.Participant_Key,
       dp.Platform_Key,
       CAST(DATEDIFF(MINUTE, '00:00', CAST(u.Usage AS TIME)) / 60.0 AS DECIMAL(6,2)) AS Usage_Hours
INTO dbo.Fact_Platform_Usage
FROM dbo.BrainRot_Cleaned s
JOIN dbo.Dim_Participant p ON p.Participant_ID = s.Participant_ID
CROSS APPLY (VALUES
    ('TikTok',         s.TikTok_Hours),
    ('Instagram',      s.Instagram_Hours),
    ('YouTube',        s.YouTube_Hours),
    ('YouTube Shorts', s.YouTube_Shorts_Hours),
    ('Facebook',       s.Facebook_Hours),
    ('Snapchat',       s.Snapchat_Hours),
    ('X',              s.X_Hours),
    ('Other',          s.Other_Social_Media_Hours)
) u(Platform_Name, Usage)
JOIN dbo.Dim_Platform dp ON dp.Platform_Name = u.Platform_Name;
GO

-- Row counts
SELECT 'Dim_Participant' AS tbl, COUNT(*) AS n FROM dbo.Dim_Participant UNION ALL
SELECT 'Fact_Screen_Time', COUNT(*) FROM dbo.Fact_Screen_Time UNION ALL
SELECT 'Fact_Digital_Behavior', COUNT(*) FROM dbo.Fact_Digital_Behavior UNION ALL
SELECT 'Fact_BRS14', COUNT(*) FROM dbo.Fact_BRS14 UNION ALL
SELECT 'Fact_Cognitive_Performance', COUNT(*) FROM dbo.Fact_Cognitive_Performance UNION ALL
SELECT 'Fact_Academic', COUNT(*) FROM dbo.Fact_Academic UNION ALL
SELECT 'Fact_Wellbeing', COUNT(*) FROM dbo.Fact_Wellbeing UNION ALL
SELECT 'Fact_Lifestyle', COUNT(*) FROM dbo.Fact_Lifestyle UNION ALL
SELECT 'Fact_Platform_Usage', COUNT(*) FROM dbo.Fact_Platform_Usage;
GO

-- NOT NULL columns
ALTER TABLE dbo.Dim_Gender                 ALTER COLUMN Gender_Key INT NOT NULL;
ALTER TABLE dbo.Dim_Age                    ALTER COLUMN Age_Key INT NOT NULL;
ALTER TABLE dbo.Dim_Geography              ALTER COLUMN Geography_Key INT NOT NULL;
ALTER TABLE dbo.Dim_Education              ALTER COLUMN Education_Key INT NOT NULL;
ALTER TABLE dbo.Dim_Socioeconomic          ALTER COLUMN Socioeconomic_Key INT NOT NULL;
ALTER TABLE dbo.Dim_Device                 ALTER COLUMN Device_Key INT NOT NULL;
ALTER TABLE dbo.Dim_Platform               ALTER COLUMN Platform_Key INT NOT NULL;
ALTER TABLE dbo.Dim_Participant            ALTER COLUMN Participant_Key INT NOT NULL;
ALTER TABLE dbo.Fact_Screen_Time           ALTER COLUMN Participant_Key INT NOT NULL;
ALTER TABLE dbo.Fact_Digital_Behavior      ALTER COLUMN Participant_Key INT NOT NULL;
ALTER TABLE dbo.Fact_BRS14                 ALTER COLUMN Participant_Key INT NOT NULL;
ALTER TABLE dbo.Fact_Cognitive_Performance ALTER COLUMN Participant_Key INT NOT NULL;
ALTER TABLE dbo.Fact_Academic              ALTER COLUMN Participant_Key INT NOT NULL;
ALTER TABLE dbo.Fact_Wellbeing             ALTER COLUMN Participant_Key INT NOT NULL;
ALTER TABLE dbo.Fact_Lifestyle             ALTER COLUMN Participant_Key INT NOT NULL;
ALTER TABLE dbo.Fact_Screen_Time           ALTER COLUMN Most_Used_Platform_Key INT NOT NULL;
ALTER TABLE dbo.Fact_Platform_Usage        ALTER COLUMN Participant_Key INT NOT NULL;
ALTER TABLE dbo.Fact_Platform_Usage        ALTER COLUMN Platform_Key INT NOT NULL;

ALTER TABLE dbo.Dim_Gender        ALTER COLUMN Gender                        NVARCHAR(30) NOT NULL;
ALTER TABLE dbo.Dim_Age           ALTER COLUMN Age_Group                     NVARCHAR(10) NOT NULL;
ALTER TABLE dbo.Dim_Age           ALTER COLUMN Generation                    NVARCHAR(20) NOT NULL;
ALTER TABLE dbo.Dim_Geography     ALTER COLUMN Country                       NVARCHAR(60) NOT NULL;
ALTER TABLE dbo.Dim_Geography     ALTER COLUMN Region                        NVARCHAR(60) NOT NULL;
ALTER TABLE dbo.Dim_Geography     ALTER COLUMN Residence_Type                NVARCHAR(30) NOT NULL;
ALTER TABLE dbo.Dim_Education     ALTER COLUMN Education_Level               NVARCHAR(40) NOT NULL;
ALTER TABLE dbo.Dim_Education     ALTER COLUMN Academic_Discipline           NVARCHAR(60) NOT NULL;
ALTER TABLE dbo.Dim_Education     ALTER COLUMN University_or_School_Type     NVARCHAR(60) NOT NULL;
ALTER TABLE dbo.Dim_Socioeconomic ALTER COLUMN Socioeconomic_Status          NVARCHAR(30) NOT NULL;
ALTER TABLE dbo.Dim_Socioeconomic ALTER COLUMN Status_Order                  INT NOT NULL;
ALTER TABLE dbo.Dim_Socioeconomic ALTER COLUMN Family_Affluence              INT NOT NULL;
ALTER TABLE dbo.Dim_Device        ALTER COLUMN Household_Device_Availability NVARCHAR(60) NOT NULL;
ALTER TABLE dbo.Dim_Device        ALTER COLUMN Primary_Device                NVARCHAR(40) NOT NULL;
ALTER TABLE dbo.Dim_Device        ALTER COLUMN Internet_Access_Type          NVARCHAR(40) NOT NULL;
ALTER TABLE dbo.Dim_Platform      ALTER COLUMN Platform_Name                 NVARCHAR(30) NOT NULL;
ALTER TABLE dbo.Dim_Platform      ALTER COLUMN Platform_Category             NVARCHAR(40) NOT NULL;
ALTER TABLE dbo.Dim_Participant   ALTER COLUMN Participant_ID                NVARCHAR(20) NOT NULL;
ALTER TABLE dbo.Dim_Participant   ALTER COLUMN Gender_Key                    INT NOT NULL;
ALTER TABLE dbo.Dim_Participant   ALTER COLUMN Age_Key                       INT NOT NULL;
ALTER TABLE dbo.Dim_Participant   ALTER COLUMN Geography_Key                 INT NOT NULL;
ALTER TABLE dbo.Dim_Participant   ALTER COLUMN Education_Key                 INT NOT NULL;
ALTER TABLE dbo.Dim_Participant   ALTER COLUMN Socioeconomic_Key             INT NOT NULL;
ALTER TABLE dbo.Dim_Participant   ALTER COLUMN Device_Key                    INT NOT NULL;
GO

-- Primary keys
ALTER TABLE dbo.Dim_Gender                 ADD CONSTRAINT PK_Dim_Gender                 PRIMARY KEY (Gender_Key);
ALTER TABLE dbo.Dim_Age                    ADD CONSTRAINT PK_Dim_Age                    PRIMARY KEY (Age_Key);
ALTER TABLE dbo.Dim_Geography              ADD CONSTRAINT PK_Dim_Geography              PRIMARY KEY (Geography_Key);
ALTER TABLE dbo.Dim_Education              ADD CONSTRAINT PK_Dim_Education              PRIMARY KEY (Education_Key);
ALTER TABLE dbo.Dim_Socioeconomic          ADD CONSTRAINT PK_Dim_Socioeconomic          PRIMARY KEY (Socioeconomic_Key);
ALTER TABLE dbo.Dim_Device                 ADD CONSTRAINT PK_Dim_Device                 PRIMARY KEY (Device_Key);
ALTER TABLE dbo.Dim_Platform               ADD CONSTRAINT PK_Dim_Platform               PRIMARY KEY (Platform_Key);
ALTER TABLE dbo.Dim_Participant            ADD CONSTRAINT PK_Dim_Participant            PRIMARY KEY (Participant_Key);
ALTER TABLE dbo.Fact_Screen_Time           ADD CONSTRAINT PK_Fact_Screen_Time           PRIMARY KEY (Participant_Key);
ALTER TABLE dbo.Fact_Digital_Behavior      ADD CONSTRAINT PK_Fact_Digital_Behavior      PRIMARY KEY (Participant_Key);
ALTER TABLE dbo.Fact_BRS14                 ADD CONSTRAINT PK_Fact_BRS14                 PRIMARY KEY (Participant_Key);
ALTER TABLE dbo.Fact_Cognitive_Performance ADD CONSTRAINT PK_Fact_Cognitive_Performance PRIMARY KEY (Participant_Key);
ALTER TABLE dbo.Fact_Academic              ADD CONSTRAINT PK_Fact_Academic              PRIMARY KEY (Participant_Key);
ALTER TABLE dbo.Fact_Wellbeing             ADD CONSTRAINT PK_Fact_Wellbeing             PRIMARY KEY (Participant_Key);
ALTER TABLE dbo.Fact_Lifestyle             ADD CONSTRAINT PK_Fact_Lifestyle             PRIMARY KEY (Participant_Key);
ALTER TABLE dbo.Fact_Platform_Usage        ADD CONSTRAINT PK_Fact_Platform_Usage        PRIMARY KEY (Participant_Key, Platform_Key);
GO

-- Unique constraints
ALTER TABLE dbo.Dim_Participant   ADD CONSTRAINT UQ_Dim_Participant_ID UNIQUE (Participant_ID);
ALTER TABLE dbo.Dim_Gender        ADD CONSTRAINT UQ_Dim_Gender         UNIQUE (Gender);
ALTER TABLE dbo.Dim_Age           ADD CONSTRAINT UQ_Dim_Age            UNIQUE (Age_Group, Generation);
ALTER TABLE dbo.Dim_Geography     ADD CONSTRAINT UQ_Dim_Geography      UNIQUE (Country, Region, Residence_Type);
ALTER TABLE dbo.Dim_Education     ADD CONSTRAINT UQ_Dim_Education      UNIQUE (Education_Level, Academic_Discipline, University_or_School_Type);
ALTER TABLE dbo.Dim_Socioeconomic ADD CONSTRAINT UQ_Dim_Socioeconomic  UNIQUE (Socioeconomic_Status, Family_Affluence);
ALTER TABLE dbo.Dim_Device        ADD CONSTRAINT UQ_Dim_Device         UNIQUE (Household_Device_Availability, Primary_Device, Internet_Access_Type);
ALTER TABLE dbo.Dim_Platform      ADD CONSTRAINT UQ_Dim_Platform_Name  UNIQUE (Platform_Name);
GO

-- Foreign keys
ALTER TABLE dbo.Dim_Participant WITH CHECK ADD CONSTRAINT FK_Participant_Gender        FOREIGN KEY (Gender_Key)        REFERENCES dbo.Dim_Gender(Gender_Key);
ALTER TABLE dbo.Dim_Participant WITH CHECK ADD CONSTRAINT FK_Participant_Age           FOREIGN KEY (Age_Key)           REFERENCES dbo.Dim_Age(Age_Key);
ALTER TABLE dbo.Dim_Participant WITH CHECK ADD CONSTRAINT FK_Participant_Geography     FOREIGN KEY (Geography_Key)     REFERENCES dbo.Dim_Geography(Geography_Key);
ALTER TABLE dbo.Dim_Participant WITH CHECK ADD CONSTRAINT FK_Participant_Education     FOREIGN KEY (Education_Key)     REFERENCES dbo.Dim_Education(Education_Key);
ALTER TABLE dbo.Dim_Participant WITH CHECK ADD CONSTRAINT FK_Participant_Socioeconomic FOREIGN KEY (Socioeconomic_Key) REFERENCES dbo.Dim_Socioeconomic(Socioeconomic_Key);
ALTER TABLE dbo.Dim_Participant WITH CHECK ADD CONSTRAINT FK_Participant_Device        FOREIGN KEY (Device_Key)        REFERENCES dbo.Dim_Device(Device_Key);

ALTER TABLE dbo.Fact_Screen_Time           WITH CHECK ADD CONSTRAINT FK_Fact_Screen_Time_Participant           FOREIGN KEY (Participant_Key) REFERENCES dbo.Dim_Participant(Participant_Key);
ALTER TABLE dbo.Fact_Digital_Behavior      WITH CHECK ADD CONSTRAINT FK_Fact_Digital_Behavior_Participant      FOREIGN KEY (Participant_Key) REFERENCES dbo.Dim_Participant(Participant_Key);
ALTER TABLE dbo.Fact_BRS14                 WITH CHECK ADD CONSTRAINT FK_Fact_BRS14_Participant                 FOREIGN KEY (Participant_Key) REFERENCES dbo.Dim_Participant(Participant_Key);
ALTER TABLE dbo.Fact_Cognitive_Performance WITH CHECK ADD CONSTRAINT FK_Fact_Cognitive_Performance_Participant FOREIGN KEY (Participant_Key) REFERENCES dbo.Dim_Participant(Participant_Key);
ALTER TABLE dbo.Fact_Academic              WITH CHECK ADD CONSTRAINT FK_Fact_Academic_Participant              FOREIGN KEY (Participant_Key) REFERENCES dbo.Dim_Participant(Participant_Key);
ALTER TABLE dbo.Fact_Wellbeing             WITH CHECK ADD CONSTRAINT FK_Fact_Wellbeing_Participant             FOREIGN KEY (Participant_Key) REFERENCES dbo.Dim_Participant(Participant_Key);
ALTER TABLE dbo.Fact_Lifestyle             WITH CHECK ADD CONSTRAINT FK_Fact_Lifestyle_Participant             FOREIGN KEY (Participant_Key) REFERENCES dbo.Dim_Participant(Participant_Key);

ALTER TABLE dbo.Fact_Screen_Time WITH CHECK ADD CONSTRAINT FK_Fact_Screen_Time_MostUsedPlatform
    FOREIGN KEY (Most_Used_Platform_Key) REFERENCES dbo.Dim_Platform(Platform_Key);

ALTER TABLE dbo.Fact_Platform_Usage WITH CHECK ADD CONSTRAINT FK_Fact_Platform_Usage_Participant
    FOREIGN KEY (Participant_Key) REFERENCES dbo.Dim_Participant(Participant_Key);
ALTER TABLE dbo.Fact_Platform_Usage WITH CHECK ADD CONSTRAINT FK_Fact_Platform_Usage_Platform
    FOREIGN KEY (Platform_Key) REFERENCES dbo.Dim_Platform(Platform_Key);
GO

-- Indexes
CREATE NONCLUSTERED INDEX IX_Dim_Participant_Gender_Key        ON dbo.Dim_Participant(Gender_Key);
CREATE NONCLUSTERED INDEX IX_Dim_Participant_Age_Key           ON dbo.Dim_Participant(Age_Key);
CREATE NONCLUSTERED INDEX IX_Dim_Participant_Geography_Key     ON dbo.Dim_Participant(Geography_Key);
CREATE NONCLUSTERED INDEX IX_Dim_Participant_Education_Key     ON dbo.Dim_Participant(Education_Key);
CREATE NONCLUSTERED INDEX IX_Dim_Participant_Socioeconomic_Key ON dbo.Dim_Participant(Socioeconomic_Key);
CREATE NONCLUSTERED INDEX IX_Dim_Participant_Device_Key        ON dbo.Dim_Participant(Device_Key);
CREATE NONCLUSTERED INDEX IX_Fact_Screen_Time_MostUsedPlatform ON dbo.Fact_Screen_Time(Most_Used_Platform_Key);
CREATE NONCLUSTERED INDEX IX_Fact_Platform_Usage_Platform      ON dbo.Fact_Platform_Usage(Platform_Key);
GO

-- Validation
SELECT t.name AS Table_Without_PK
FROM sys.tables t
WHERE OBJECTPROPERTY(t.object_id, 'TableHasPrimaryKey') = 0
  AND t.name <> 'BrainRot_Cleaned';

SELECT t.name AS Table_Name, kc.name AS PK_Name, c.name AS PK_Column, ic.key_ordinal
FROM sys.key_constraints kc
JOIN sys.tables t         ON t.object_id = kc.parent_object_id
JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
JOIN sys.columns c        ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE kc.type = 'PK'
ORDER BY t.name, ic.key_ordinal;

SELECT OBJECT_NAME(fkc.parent_object_id) AS Child_Table,
       COL_NAME(fkc.parent_object_id, fkc.parent_column_id) AS Child_Column,
       OBJECT_NAME(fkc.referenced_object_id) AS Parent_Table,
       COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id) AS Parent_Column,
       fk.is_not_trusted
FROM sys.foreign_key_columns fkc
JOIN sys.foreign_keys fk ON fk.object_id = fkc.constraint_object_id
ORDER BY Parent_Table, Child_Table;

SELECT 'BrainRot_Cleaned (source)' AS tbl, COUNT(*) AS n FROM dbo.BrainRot_Cleaned UNION ALL
SELECT 'Dim_Participant', COUNT(*) FROM dbo.Dim_Participant UNION ALL
SELECT 'Fact_Screen_Time', COUNT(*) FROM dbo.Fact_Screen_Time UNION ALL
SELECT 'Fact_Digital_Behavior', COUNT(*) FROM dbo.Fact_Digital_Behavior UNION ALL
SELECT 'Fact_BRS14', COUNT(*) FROM dbo.Fact_BRS14 UNION ALL
SELECT 'Fact_Cognitive_Performance', COUNT(*) FROM dbo.Fact_Cognitive_Performance UNION ALL
SELECT 'Fact_Academic', COUNT(*) FROM dbo.Fact_Academic UNION ALL
SELECT 'Fact_Wellbeing', COUNT(*) FROM dbo.Fact_Wellbeing UNION ALL
SELECT 'Fact_Lifestyle', COUNT(*) FROM dbo.Fact_Lifestyle UNION ALL
SELECT 'Fact_Platform_Usage', COUNT(*) FROM dbo.Fact_Platform_Usage;
GO
