-- ============================================================================
-- Fix Stuck NGO Invitations Execution Script
-- ============================================================================
-- This script fixes any NGO users whose setup failed because the database
-- trigger missed them due to race conditions.
-- Run this in your Supabase SQL Editor.
-- ============================================================================

DO $$
DECLARE
    invitation record;
    new_ngo_id uuid;
BEGIN
    FOR invitation IN 
        SELECT i.* 
        FROM ngo_invitations i 
        JOIN auth.users u ON u.id = i.supabase_user_id 
        WHERE i.status = 'pending' 
        AND NOT EXISTS (SELECT 1 FROM ngo_users nu WHERE nu.user_id = i.supabase_user_id)
    LOOP
        -- Check if NGO actually exists already
        SELECT id INTO new_ngo_id FROM ngos WHERE company_id = invitation.company_id AND legal_name = invitation.ngo_name LIMIT 1;
        
        -- Create it gracefully if it bypasses existing logic
        IF new_ngo_id IS NULL THEN
            INSERT INTO ngos (company_id, invitation_id, legal_name, registration_type, contact, address, status) 
            VALUES (
                invitation.company_id, 
                invitation.id, 
                invitation.ngo_name, 
                'pending',
                jsonb_build_object('email', invitation.ngo_email), 
                '{}'::jsonb,
                'invited'
            )
            RETURNING id INTO new_ngo_id;
        END IF;
        
        -- Link the user into ngo_users properly
        INSERT INTO ngo_users (user_id, ngo_id) VALUES (invitation.supabase_user_id, new_ngo_id) ON CONFLICT DO NOTHING;
        
        -- Correct the role from 'Company User' (incorrect default) to 'NGO User'
        UPDATE profiles SET role = 'NGO User' WHERE id = invitation.supabase_user_id;

        -- Optionally update invitation to accepted (Uncomment if you want to auto-accept them here)
        -- UPDATE ngo_invitations SET status = 'accepted', accepted_at = NOW() WHERE id = invitation.id;
    END LOOP;
END;
$$;
