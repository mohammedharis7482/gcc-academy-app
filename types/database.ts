
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "academies": {
                  Row: {
                    "address": string | null,"created_at": string,"created_by": string | null,"email": string | null,"established_year": number | null,"id": string,"name": string,"office_hours": string | null,"phone": string | null,"registration_id": string | null,"short_name": string,"updated_at": string,"updated_by": string | null,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"established_year"?: number | null,"id"?: string,"name": string,"office_hours"?: string | null,"phone"?: string | null,"registration_id"?: string | null,"short_name": string,"updated_at"?: string,"updated_by"?: string | null,"whatsapp"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"established_year"?: number | null,"id"?: string,"name"?: string,"office_hours"?: string | null,"phone"?: string | null,"registration_id"?: string | null,"short_name"?: string,"updated_at"?: string,"updated_by"?: string | null,"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"announcement_squads": {
                  Row: {
                    "announcement_id": string,"squad_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement_id": string,"squad_id": string
                  }
                  Update: {
                    "announcement_id"?: string,"squad_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcement_squads_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_squads_squad_id_fkey"
      columns: ["squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                },"announcements": {
                  Row: {
                    "academy_id": string,"audience": Database["public"]['Enums']["announcement_audience"],"author_id": string,"id": string,"message": string,"priority": Database["public"]['Enums']["priority"],"published_at": string,"title": string,"type": Database["public"]['Enums']["announcement_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"audience": Database["public"]['Enums']["announcement_audience"],"author_id"?: string,"id"?: string,"message": string,"priority"?: Database["public"]['Enums']["priority"],"published_at"?: string,"title": string,"type"?: Database["public"]['Enums']["announcement_type"]
                  }
                  Update: {
                    "academy_id"?: string,"audience"?: Database["public"]['Enums']["announcement_audience"],"author_id"?: string,"id"?: string,"message"?: string,"priority"?: Database["public"]['Enums']["priority"],"published_at"?: string,"title"?: string,"type"?: Database["public"]['Enums']["announcement_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcements_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"approvals": {
                  Row: {
                    "academy_id": string,"amount": number | null,"coach_id": string | null,"decided_by": string | null,"decided_on": string | null,"id": string,"kind": Database["public"]['Enums']["approval_kind"],"player_id": string | null,"requested_by": string | null,"requested_by_label": string | null,"requested_on": string,"state": Database["public"]['Enums']["approval_state"],"summary": string,"target_squad_id": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"amount"?: number | null,"coach_id"?: string | null,"decided_by"?: string | null,"decided_on"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["approval_kind"],"player_id"?: string | null,"requested_by"?: string | null,"requested_by_label"?: string | null,"requested_on"?: string,"state"?: Database["public"]['Enums']["approval_state"],"summary": string,"target_squad_id"?: string | null,"title": string
                  }
                  Update: {
                    "academy_id"?: string,"amount"?: number | null,"coach_id"?: string | null,"decided_by"?: string | null,"decided_on"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["approval_kind"],"player_id"?: string | null,"requested_by"?: string | null,"requested_by_label"?: string | null,"requested_on"?: string,"state"?: Database["public"]['Enums']["approval_state"],"summary"?: string,"target_squad_id"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "approvals_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approvals_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coach_directory_v"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approvals_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approvals_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approvals_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approvals_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "squad_emergency_contacts_v"
      referencedColumns: ["player_id"]
    },{
      foreignKeyName: "approvals_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approvals_target_squad_id_fkey"
      columns: ["target_squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                },"assessment_ratings": {
                  Row: {
                    "assessment_id": string,"rating": number,"skill": Database["public"]['Enums']["skill_key"]
                  }
                  ComputedFields: never
                  Insert: {
                    "assessment_id": string,"rating": number,"skill": Database["public"]['Enums']["skill_key"]
                  }
                  Update: {
                    "assessment_id"?: string,"rating"?: number,"skill"?: Database["public"]['Enums']["skill_key"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_ratings_assessment_id_fkey"
      columns: ["assessment_id"]
isOneToOne: false
      referencedRelation: "assessments"
      referencedColumns: ["id"]
    }
                  ]
                },"assessment_videos": {
                  Row: {
                    "assessment_id": string,"video_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assessment_id": string,"video_id": string
                  }
                  Update: {
                    "assessment_id"?: string,"video_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_videos_assessment_id_fkey"
      columns: ["assessment_id"]
isOneToOne: false
      referencedRelation: "assessments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_videos_video_id_fkey"
      columns: ["video_id"]
isOneToOne: false
      referencedRelation: "videos"
      referencedColumns: ["id"]
    }
                  ]
                },"assessments": {
                  Row: {
                    "coach_id": string,"comment": string,"created_at": string,"created_by": string | null,"goal_due_label": string | null,"goal_progress": number | null,"goal_target": string | null,"goal_title": string | null,"id": string,"improvement_area": string,"mode": Database["public"]['Enums']["assessment_mode"],"period_label": string,"player_id": string,"published_at": string,"session_id": string | null,"squad_id": string,"strength": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id": string,"comment": string,"created_at"?: string,"created_by"?: string | null,"goal_due_label"?: string | null,"goal_progress"?: number | null,"goal_target"?: string | null,"goal_title"?: string | null,"id"?: string,"improvement_area": string,"mode": Database["public"]['Enums']["assessment_mode"],"period_label": string,"player_id": string,"published_at"?: string,"session_id"?: string | null,"squad_id": string,"strength": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "coach_id"?: string,"comment"?: string,"created_at"?: string,"created_by"?: string | null,"goal_due_label"?: string | null,"goal_progress"?: number | null,"goal_target"?: string | null,"goal_title"?: string | null,"id"?: string,"improvement_area"?: string,"mode"?: Database["public"]['Enums']["assessment_mode"],"period_label"?: string,"player_id"?: string,"published_at"?: string,"session_id"?: string | null,"squad_id"?: string,"strength"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessments_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coach_directory_v"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessments_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessments_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessments_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "squad_emergency_contacts_v"
      referencedColumns: ["player_id"]
    },{
      foreignKeyName: "assessments_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "training_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessments_squad_id_fkey"
      columns: ["squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance": {
                  Row: {
                    "marked_at": string,"marked_by": string | null,"note": string | null,"player_id": string,"session_id": string,"status": Database["public"]['Enums']["attendance_mark"]
                  }
                  ComputedFields: never
                  Insert: {
                    "marked_at"?: string,"marked_by"?: string | null,"note"?: string | null,"player_id": string,"session_id": string,"status": Database["public"]['Enums']["attendance_mark"]
                  }
                  Update: {
                    "marked_at"?: string,"marked_by"?: string | null,"note"?: string | null,"player_id"?: string,"session_id"?: string,"status"?: Database["public"]['Enums']["attendance_mark"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "squad_emergency_contacts_v"
      referencedColumns: ["player_id"]
    },{
      foreignKeyName: "attendance_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "training_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"after": Json | null,"at": string,"before": Json | null,"id": number,"record_id": string,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after"?: Json | null,"at"?: string,"before"?: Json | null,"id"?: never,"record_id": string,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after"?: Json | null,"at"?: string,"before"?: Json | null,"id"?: never,"record_id"?: string,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"coaches": {
                  Row: {
                    "academy_id": string,"archived_at": string | null,"availability": Database["public"]['Enums']["coach_availability"],"certification": string | null,"created_at": string,"created_by": string | null,"email": string | null,"engagement": Database["public"]['Enums']["coach_engagement"],"id": string,"joined_on": string,"monthly_salary": number,"name": string,"phone": string | null,"profile_id": string | null,"role_title": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"archived_at"?: string | null,"availability"?: Database["public"]['Enums']["coach_availability"],"certification"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"engagement": Database["public"]['Enums']["coach_engagement"],"id"?: string,"joined_on"?: string,"monthly_salary": number,"name": string,"phone"?: string | null,"profile_id"?: string | null,"role_title": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"archived_at"?: string | null,"availability"?: Database["public"]['Enums']["coach_availability"],"certification"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"engagement"?: Database["public"]['Enums']["coach_engagement"],"id"?: string,"joined_on"?: string,"monthly_salary"?: number,"name"?: string,"phone"?: string | null,"profile_id"?: string | null,"role_title"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "coaches_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coaches_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"device_tokens": {
                  Row: {
                    "expo_push_token": string,"platform": string,"profile_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "expo_push_token": string,"platform": string,"profile_id": string,"updated_at"?: string
                  }
                  Update: {
                    "expo_push_token"?: string,"platform"?: string,"profile_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "device_tokens_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "academy_id": string,"amount": number,"category": Database["public"]['Enums']["expense_category"],"coach_id": string | null,"created_at": string,"created_by": string | null,"id": string,"method": Database["public"]['Enums']["payment_method"],"note": string,"paid_on": string,"paid_to": string,"period": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"amount": number,"category": Database["public"]['Enums']["expense_category"],"coach_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"method": Database["public"]['Enums']["payment_method"],"note"?: string,"paid_on"?: string,"paid_to": string,"period": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"amount"?: number,"category"?: Database["public"]['Enums']["expense_category"],"coach_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"note"?: string,"paid_on"?: string,"paid_to"?: string,"period"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coach_directory_v"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    }
                  ]
                },"feed_reads": {
                  Row: {
                    "item_key": string,"profile_id": string,"read_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "item_key": string,"profile_id": string,"read_at"?: string
                  }
                  Update: {
                    "item_key"?: string,"profile_id"?: string,"read_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feed_reads_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"fees": {
                  Row: {
                    "base_amount": number,"concession_amount": number,"created_at": string,"created_by": string | null,"due_date": string,"id": string,"period": string,"player_id": string,"squad_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "base_amount": number,"concession_amount"?: number,"created_at"?: string,"created_by"?: string | null,"due_date": string,"id"?: string,"period": string,"player_id": string,"squad_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "base_amount"?: number,"concession_amount"?: number,"created_at"?: string,"created_by"?: string | null,"due_date"?: string,"id"?: string,"period"?: string,"player_id"?: string,"squad_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "fees_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fees_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "squad_emergency_contacts_v"
      referencedColumns: ["player_id"]
    },{
      foreignKeyName: "fees_squad_id_fkey"
      columns: ["squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                },"grounds": {
                  Row: {
                    "academy_id": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"id"?: string,"name": string
                  }
                  Update: {
                    "academy_id"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "grounds_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    }
                  ]
                },"guardians": {
                  Row: {
                    "academy_id": string,"created_at": string,"created_by": string | null,"email": string | null,"emergency_phone": string | null,"id": string,"name": string,"phone": string,"profile_id": string | null,"relationship": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"emergency_phone"?: string | null,"id"?: string,"name": string,"phone": string,"profile_id"?: string | null,"relationship": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"emergency_phone"?: string | null,"id"?: string,"name"?: string,"phone"?: string,"profile_id"?: string | null,"relationship"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "guardians_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guardians_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"income": {
                  Row: {
                    "academy_id": string,"amount": number,"category": Database["public"]['Enums']["income_category"],"created_at": string,"created_by": string | null,"id": string,"method": Database["public"]['Enums']["payment_method"],"note": string,"period": string,"received_from": string,"received_on": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"amount": number,"category": Database["public"]['Enums']["income_category"],"created_at"?: string,"created_by"?: string | null,"id"?: string,"method": Database["public"]['Enums']["payment_method"],"note"?: string,"period": string,"received_from": string,"received_on"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"amount"?: number,"category"?: Database["public"]['Enums']["income_category"],"created_at"?: string,"created_by"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"note"?: string,"period"?: string,"received_from"?: string,"received_on"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "income_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_preferences": {
                  Row: {
                    "academy_announcements": boolean,"fee_reminders": boolean,"learning_recommendations": boolean,"profile_id": string,"progress_feedback": boolean,"training_updates": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_announcements"?: boolean,"fee_reminders"?: boolean,"learning_recommendations"?: boolean,"profile_id": string,"progress_feedback"?: boolean,"training_updates"?: boolean
                  }
                  Update: {
                    "academy_announcements"?: boolean,"fee_reminders"?: boolean,"learning_recommendations"?: boolean,"profile_id"?: string,"progress_feedback"?: boolean,"training_updates"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"created_at": string,"fee_id": string,"gateway_payment_id": string | null,"id": string,"method": Database["public"]['Enums']["payment_method"],"receipt_number": string,"received_on": string,"recorded_by": string | null,"reference": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"fee_id": string,"gateway_payment_id"?: string | null,"id"?: string,"method": Database["public"]['Enums']["payment_method"],"receipt_number"?: string,"received_on"?: string,"recorded_by"?: string | null,"reference"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"fee_id"?: string,"gateway_payment_id"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"receipt_number"?: string,"received_on"?: string,"recorded_by"?: string | null,"reference"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_fee_id_fkey"
      columns: ["fee_id"]
isOneToOne: false
      referencedRelation: "fee_status_v"
      referencedColumns: ["fee_id"]
    },{
      foreignKeyName: "payments_fee_id_fkey"
      columns: ["fee_id"]
isOneToOne: false
      referencedRelation: "fees"
      referencedColumns: ["id"]
    }
                  ]
                },"player_guardians": {
                  Row: {
                    "guardian_id": string,"is_primary": boolean,"player_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "guardian_id": string,"is_primary"?: boolean,"player_id": string
                  }
                  Update: {
                    "guardian_id"?: string,"is_primary"?: boolean,"player_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "player_guardians_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "guardians"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_guardians_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_guardians_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "squad_emergency_contacts_v"
      referencedColumns: ["player_id"]
    }
                  ]
                },"players": {
                  Row: {
                    "academy_id": string,"created_at": string,"created_by": string | null,"date_of_birth": string | null,"dominant_foot": Database["public"]['Enums']["dominant_foot"],"enrolled_on": string,"enrolment_status": Database["public"]['Enums']["enrolment_status"],"full_name": string,"id": string,"jersey_number": number,"photo_consent": boolean,"photo_path": string | null,"plan": string,"player_code": string,"position": Database["public"]['Enums']["player_position"],"squad_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"created_at"?: string,"created_by"?: string | null,"date_of_birth"?: string | null,"dominant_foot"?: Database["public"]['Enums']["dominant_foot"],"enrolled_on"?: string,"enrolment_status"?: Database["public"]['Enums']["enrolment_status"],"full_name": string,"id"?: string,"jersey_number": number,"photo_consent"?: boolean,"photo_path"?: string | null,"plan": string,"player_code": string,"position"?: Database["public"]['Enums']["player_position"],"squad_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"created_at"?: string,"created_by"?: string | null,"date_of_birth"?: string | null,"dominant_foot"?: Database["public"]['Enums']["dominant_foot"],"enrolled_on"?: string,"enrolment_status"?: Database["public"]['Enums']["enrolment_status"],"full_name"?: string,"id"?: string,"jersey_number"?: number,"photo_consent"?: boolean,"photo_path"?: string | null,"plan"?: string,"player_code"?: string,"position"?: Database["public"]['Enums']["player_position"],"squad_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "players_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "players_squad_id_fkey"
      columns: ["squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "academy_id": string,"created_at": string,"created_by": string | null,"display_name": string,"email": string | null,"id": string,"language": string,"last_seen_at": string | null,"phone": string | null,"role": Database["public"]['Enums']["app_role"],"staff_code": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"created_at"?: string,"created_by"?: string | null,"display_name": string,"email"?: string | null,"id": string,"language"?: string,"last_seen_at"?: string | null,"phone"?: string | null,"role": Database["public"]['Enums']["app_role"],"staff_code"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"created_at"?: string,"created_by"?: string | null,"display_name"?: string,"email"?: string | null,"id"?: string,"language"?: string,"last_seen_at"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"staff_code"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    }
                  ]
                },"squad_coaches": {
                  Row: {
                    "coach_id": string,"squad_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id": string,"squad_id": string
                  }
                  Update: {
                    "coach_id"?: string,"squad_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "squad_coaches_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coach_directory_v"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "squad_coaches_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "squad_coaches_squad_id_fkey"
      columns: ["squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                },"squads": {
                  Row: {
                    "academy_id": string,"age_category": Database["public"]['Enums']["age_category"],"batch": string,"capacity": number,"code": string,"created_at": string,"created_by": string | null,"ground_id": string | null,"head_coach_id": string | null,"id": string,"monthly_fee": number,"name": string,"status": Database["public"]['Enums']["squad_status"],"training_days": (string)[],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"age_category": Database["public"]['Enums']["age_category"],"batch": string,"capacity": number,"code": string,"created_at"?: string,"created_by"?: string | null,"ground_id"?: string | null,"head_coach_id"?: string | null,"id"?: string,"monthly_fee": number,"name": string,"status"?: Database["public"]['Enums']["squad_status"],"training_days"?: (string)[],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"age_category"?: Database["public"]['Enums']["age_category"],"batch"?: string,"capacity"?: number,"code"?: string,"created_at"?: string,"created_by"?: string | null,"ground_id"?: string | null,"head_coach_id"?: string | null,"id"?: string,"monthly_fee"?: number,"name"?: string,"status"?: Database["public"]['Enums']["squad_status"],"training_days"?: (string)[],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "squads_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "squads_ground_id_fkey"
      columns: ["ground_id"]
isOneToOne: false
      referencedRelation: "grounds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "squads_head_coach_id_fkey"
      columns: ["head_coach_id"]
isOneToOne: false
      referencedRelation: "coach_directory_v"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "squads_head_coach_id_fkey"
      columns: ["head_coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    }
                  ]
                },"training_plans": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"created_by": string | null,"drills": NonNullable<Json>,"focus_area_ids": (string)[],"notes": string,"objectives": NonNullable<Json>,"session_id": string,"status": string,"updated_at": string,"updated_by": string | null,"video_ids": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"drills"?: NonNullable<Json>,"focus_area_ids"?: (string)[],"notes"?: string,"objectives"?: NonNullable<Json>,"session_id": string,"status"?: string,"updated_at"?: string,"updated_by"?: string | null,"video_ids"?: (string)[]
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"drills"?: NonNullable<Json>,"focus_area_ids"?: (string)[],"notes"?: string,"objectives"?: NonNullable<Json>,"session_id"?: string,"status"?: string,"updated_at"?: string,"updated_by"?: string | null,"video_ids"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "training_plans_session_id_fkey"
      columns: ["session_id"]
isOneToOne: true
      referencedRelation: "training_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"training_sessions": {
                  Row: {
                    "attendance_submitted_at": string | null,"attendance_submitted_by": string | null,"coach_id": string,"created_at": string,"created_by": string | null,"end_time": string,"focus_note": string | null,"ground_id": string | null,"id": string,"notified_at": string | null,"published_at": string,"session_date": string,"squad_id": string,"start_time": string,"status": Database["public"]['Enums']["session_status"],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attendance_submitted_at"?: string | null,"attendance_submitted_by"?: string | null,"coach_id": string,"created_at"?: string,"created_by"?: string | null,"end_time": string,"focus_note"?: string | null,"ground_id"?: string | null,"id"?: string,"notified_at"?: string | null,"published_at"?: string,"session_date": string,"squad_id": string,"start_time": string,"status"?: Database["public"]['Enums']["session_status"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "attendance_submitted_at"?: string | null,"attendance_submitted_by"?: string | null,"coach_id"?: string,"created_at"?: string,"created_by"?: string | null,"end_time"?: string,"focus_note"?: string | null,"ground_id"?: string | null,"id"?: string,"notified_at"?: string | null,"published_at"?: string,"session_date"?: string,"squad_id"?: string,"start_time"?: string,"status"?: Database["public"]['Enums']["session_status"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "training_sessions_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coach_directory_v"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_sessions_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_sessions_ground_id_fkey"
      columns: ["ground_id"]
isOneToOne: false
      referencedRelation: "grounds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_sessions_squad_id_fkey"
      columns: ["squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                },"video_assignment_targets": {
                  Row: {
                    "assignment_id": string,"id": string,"player_id": string | null,"squad_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id": string,"id"?: string,"player_id"?: string | null,"squad_id"?: string | null
                  }
                  Update: {
                    "assignment_id"?: string,"id"?: string,"player_id"?: string | null,"squad_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "video_assignment_targets_assignment_id_fkey"
      columns: ["assignment_id"]
isOneToOne: false
      referencedRelation: "video_assignments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "video_assignment_targets_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "video_assignment_targets_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "squad_emergency_contacts_v"
      referencedColumns: ["player_id"]
    },{
      foreignKeyName: "video_assignment_targets_squad_id_fkey"
      columns: ["squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                },"video_assignments": {
                  Row: {
                    "assigned_by": string,"created_at": string,"created_by": string | null,"due_date": string | null,"id": string,"message": string | null,"video_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_by": string,"created_at"?: string,"created_by"?: string | null,"due_date"?: string | null,"id"?: string,"message"?: string | null,"video_id": string
                  }
                  Update: {
                    "assigned_by"?: string,"created_at"?: string,"created_by"?: string | null,"due_date"?: string | null,"id"?: string,"message"?: string | null,"video_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "video_assignments_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "coach_directory_v"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "video_assignments_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "video_assignments_video_id_fkey"
      columns: ["video_id"]
isOneToOne: false
      referencedRelation: "videos"
      referencedColumns: ["id"]
    }
                  ]
                },"video_progress": {
                  Row: {
                    "completed_at": string | null,"player_id": string,"status": Database["public"]['Enums']["video_progress_status"],"updated_at": string,"video_id": string,"watched_seconds": number
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"player_id": string,"status"?: Database["public"]['Enums']["video_progress_status"],"updated_at"?: string,"video_id": string,"watched_seconds"?: number
                  }
                  Update: {
                    "completed_at"?: string | null,"player_id"?: string,"status"?: Database["public"]['Enums']["video_progress_status"],"updated_at"?: string,"video_id"?: string,"watched_seconds"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "video_progress_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "video_progress_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "squad_emergency_contacts_v"
      referencedColumns: ["player_id"]
    },{
      foreignKeyName: "video_progress_video_id_fkey"
      columns: ["video_id"]
isOneToOne: false
      referencedRelation: "videos"
      referencedColumns: ["id"]
    }
                  ]
                },"videos": {
                  Row: {
                    "academy_id": string,"category": Database["public"]['Enums']["video_category"],"coach_note": string,"created_at": string,"created_by": string | null,"description": string,"duration_seconds": number,"id": string,"is_recommended": boolean,"learning_objective": string,"practice_points": (string)[],"presenter_coach_id": string | null,"published_at": string | null,"slug": string,"storage_path": string | null,"suitable_categories": (Database["public"]['Enums']["age_category"])[],"thumbnail_path": string | null,"title": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"category": Database["public"]['Enums']["video_category"],"coach_note"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"duration_seconds": number,"id"?: string,"is_recommended"?: boolean,"learning_objective"?: string,"practice_points"?: (string)[],"presenter_coach_id"?: string | null,"published_at"?: string | null,"slug": string,"storage_path"?: string | null,"suitable_categories"?: (Database["public"]['Enums']["age_category"])[],"thumbnail_path"?: string | null,"title": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"category"?: Database["public"]['Enums']["video_category"],"coach_note"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"duration_seconds"?: number,"id"?: string,"is_recommended"?: boolean,"learning_objective"?: string,"practice_points"?: (string)[],"presenter_coach_id"?: string | null,"published_at"?: string | null,"slug"?: string,"storage_path"?: string | null,"suitable_categories"?: (Database["public"]['Enums']["age_category"])[],"thumbnail_path"?: string | null,"title"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "videos_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "videos_presenter_coach_id_fkey"
      columns: ["presenter_coach_id"]
isOneToOne: false
      referencedRelation: "coach_directory_v"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "videos_presenter_coach_id_fkey"
      columns: ["presenter_coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "admin_activity_v": {
                  Row: {
                    "action": string,"actor_id": string | null,"at": string,"id": number,"record_id": string,"table_name": string,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "action"?: string | null,"actor_id"?: string | null,"at"?: string | null,"id"?: number | null,"record_id"?: string | null,"table_name"?: string | null,"title"?: never
                         }
                        Update: {
                           "action"?: string | null,"actor_id"?: string | null,"at"?: string | null,"id"?: number | null,"record_id"?: string | null,"table_name"?: string | null,"title"?: never
                         }
                        Relationships: [
                    
                  ]
                },"coach_directory_v": {
                  Row: {
                    "availability": Database["public"]['Enums']["coach_availability"],"id": string,"name": string,"profile_id": string | null,"role_title": string
                  }
                  ComputedFields: never
                  Insert: {
                           "availability"?: Database["public"]['Enums']["coach_availability"] | null,"id"?: string | null,"name"?: string | null,"profile_id"?: string | null,"role_title"?: string | null
                         }
                        Update: {
                           "availability"?: Database["public"]['Enums']["coach_availability"] | null,"id"?: string | null,"name"?: string | null,"profile_id"?: string | null,"role_title"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "coaches_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"collection_summary_v": {
                  Row: {
                    "billed": number | null,"collected": number | null,"collection_rate": number | null,"overdue": number,"overdue_count": number,"paid_count": number,"pending": number,"pending_count": number,"period": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"expense_breakdown_v": {
                  Row: {
                    "amount": number | null,"category": Database["public"]['Enums']["expense_category"],"entries": number,"period": string,"share": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"fee_status_v": {
                  Row: {
                    "amount_due": number | null,"base_amount": number,"concession_amount": number,"due_date": string,"fee_id": string,"full_name": string,"method": Database["public"]['Enums']["payment_method"] | null,"paid_on": string | null,"period": string,"player_code": string,"player_id": string,"receipt_number": string | null,"reference": string | null,"squad_id": string,"squad_name": string,"status": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "fees_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fees_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "squad_emergency_contacts_v"
      referencedColumns: ["player_id"]
    },{
      foreignKeyName: "fees_squad_id_fkey"
      columns: ["squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                },"money_summary_v": {
                  Row: {
                    "expense_count": number,"fee_income": number,"income_count": number | null,"money_in": number | null,"money_out": number,"net": number | null,"other_income": number,"period": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"player_attendance_v": {
                  Row: {
                    "absent": number,"last_attended_on": string | null,"late": number,"marked": number,"percentage": number | null,"player_id": string,"present": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "attendance_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "squad_emergency_contacts_v"
      referencedColumns: ["player_id"]
    }
                  ]
                },"player_feed_v": {
                  Row: {
                    "action_type": string | null,"body": string | null,"category": string | null,"item_key": string | null,"player_id": string | null,"priority": string | null,"published_at": string | null,"target_id": string | null,"title": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"squad_emergency_contacts_v": {
                  Row: {
                    "emergency_phone": string,"guardian_name": string,"player_id": string,"squad_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "players_squad_id_fkey"
      columns: ["squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                },"squad_plan_videos_v": {
                  Row: {
                    "session_id": string,"squad_id": string,"status": string,"video_ids": (string)[]
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "training_plans_session_id_fkey"
      columns: ["session_id"]
isOneToOne: true
      referencedRelation: "training_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_sessions_squad_id_fkey"
      columns: ["squad_id"]
isOneToOne: false
      referencedRelation: "squads"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "assign_video":
{ Args: { "p_due_date"?: string,"p_message"?: string,"p_player_ids"?: (string)[],"p_squad_ids"?: (string)[],"p_video_id": string }; Returns: {
              "assigned_by": string,
"created_at": string,
"created_by": string | null,
"due_date": string | null,
"id": string,
"message": string | null,
"video_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "video_assignments"
        isOneToOne: true
        isSetofReturn: false
      } },
"coach_salaries":
{ Args: { "p_period": string }; Returns: {
              "amount": number,"coach_id": string,"coach_name": string,"engagement": Database["public"]['Enums']["coach_engagement"],"expense_id": string,"method": Database["public"]['Enums']["payment_method"],"paid_on": string,"period": string,"role_title": string,"status": string
            }[]
                           },
"decide_approval":
{ Args: { "p_approval_id": string,"p_state": Database["public"]['Enums']["approval_state"] }; Returns: {
              "academy_id": string,
"amount": number | null,
"coach_id": string | null,
"decided_by": string | null,
"decided_on": string | null,
"id": string,
"kind": Database["public"]['Enums']["approval_kind"],
"player_id": string | null,
"requested_by": string | null,
"requested_by_label": string | null,
"requested_on": string,
"state": Database["public"]['Enums']["approval_state"],
"summary": string,
"target_squad_id": string | null,
"title": string
            }
                          SetofOptions: {
        from: "*"
        to: "approvals"
        isOneToOne: true
        isSetofReturn: false
      } },
"enrol_member":
{ Args: { "p_date_of_birth": string,"p_email"?: string,"p_enrolment_status": Database["public"]['Enums']["enrolment_status"],"p_full_name": string,"p_guardian_name": string,"p_phone": string,"p_plan": string,"p_position": Database["public"]['Enums']["player_position"],"p_relationship": string,"p_squad_id": string }; Returns: {
              "academy_id": string,
"created_at": string,
"created_by": string | null,
"date_of_birth": string | null,
"dominant_foot": Database["public"]['Enums']["dominant_foot"],
"enrolled_on": string,
"enrolment_status": Database["public"]['Enums']["enrolment_status"],
"full_name": string,
"id": string,
"jersey_number": number,
"photo_consent": boolean,
"photo_path": string | null,
"plan": string,
"player_code": string,
"position": Database["public"]['Enums']["player_position"],
"squad_id": string,
"updated_at": string,
"updated_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "players"
        isOneToOne: true
        isSetofReturn: false
      } },
"publish_assessment":
{ Args: { "p_comment": string,"p_goal_due_label"?: string,"p_goal_progress"?: number,"p_goal_target"?: string,"p_goal_title"?: string,"p_improvement_area": string,"p_mode": Database["public"]['Enums']["assessment_mode"],"p_period_label": string,"p_player_id": string,"p_ratings"?: Json,"p_session_id"?: string,"p_strength": string,"p_video_ids"?: (string)[] }; Returns: {
              "coach_id": string,
"comment": string,
"created_at": string,
"created_by": string | null,
"goal_due_label": string | null,
"goal_progress": number | null,
"goal_target": string | null,
"goal_title": string | null,
"id": string,
"improvement_area": string,
"mode": Database["public"]['Enums']["assessment_mode"],
"period_label": string,
"player_id": string,
"published_at": string,
"session_id": string | null,
"squad_id": string,
"strength": string,
"updated_at": string,
"updated_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "assessments"
        isOneToOne: true
        isSetofReturn: false
      } },
"record_payment":
{ Args: { "p_fee_id": string,"p_method": Database["public"]['Enums']["payment_method"],"p_reference"?: string }; Returns: {
              "amount": number,
"created_at": string,
"fee_id": string,
"gateway_payment_id": string | null,
"id": string,
"method": Database["public"]['Enums']["payment_method"],
"receipt_number": string,
"received_on": string,
"recorded_by": string | null,
"reference": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "payments"
        isOneToOne: true
        isSetofReturn: false
      } },
"save_attendance":
{ Args: { "p_entries": Json,"p_session_id": string }; Returns: {
              "attendance_submitted_at": string | null,
"attendance_submitted_by": string | null,
"coach_id": string,
"created_at": string,
"created_by": string | null,
"end_time": string,
"focus_note": string | null,
"ground_id": string | null,
"id": string,
"notified_at": string | null,
"published_at": string,
"session_date": string,
"squad_id": string,
"start_time": string,
"status": Database["public"]['Enums']["session_status"],
"updated_at": string,
"updated_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "training_sessions"
        isOneToOne: true
        isSetofReturn: false
      } },
"squad_reports":
{ Args: { "p_period": string }; Returns: {
              "average_attendance": number,"capacity": number,"collection_rate": number,"member_count": number,"outstanding_amount": number,"squad_id": string,"squad_name": string
            }[]
                           },
"update_member":
{ Args: { "p_email"?: string,"p_enrolment_status": Database["public"]['Enums']["enrolment_status"],"p_full_name": string,"p_guardian_name": string,"p_phone": string,"p_plan": string,"p_player_id": string,"p_position": Database["public"]['Enums']["player_position"],"p_relationship": string,"p_squad_id": string }; Returns: {
              "academy_id": string,
"created_at": string,
"created_by": string | null,
"date_of_birth": string | null,
"dominant_foot": Database["public"]['Enums']["dominant_foot"],
"enrolled_on": string,
"enrolment_status": Database["public"]['Enums']["enrolment_status"],
"full_name": string,
"id": string,
"jersey_number": number,
"photo_consent": boolean,
"photo_path": string | null,
"plan": string,
"player_code": string,
"position": Database["public"]['Enums']["player_position"],
"squad_id": string,
"updated_at": string,
"updated_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "players"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "age_category": "U10"|"U13"|"U15","announcement_audience": "all-players"|"squads"|"coaches","announcement_type": "Match"|"Camp"|"Holiday"|"Schedule Change"|"Academy Event"|"General Notice"|"Payment Reminder","app_role": "owner"|"admin"|"coach"|"parent","approval_kind": "enrolment"|"squad-transfer"|"fee-concession"|"coach-leave","approval_state": "pending"|"approved"|"declined","assessment_mode": "quick-feedback"|"full-assessment","attendance_mark": "present"|"absent"|"late"|"not-marked","coach_availability": "available"|"on-leave","coach_engagement": "Full-time"|"Part-time"|"Guest","dominant_foot": "Right"|"Left"|"Both"|"Not recorded","enrolment_status": "trial"|"active"|"paused"|"left","expense_category": "Coach Salary"|"Ground Rent"|"Equipment"|"Transportation"|"Tournament"|"Events"|"Marketing"|"Maintenance"|"Office"|"Other","income_category": "Camp Fees"|"Tournament Fees"|"Sponsorship"|"Merchandise"|"Other","payment_method": "Cash"|"Bank Transfer"|"UPI"|"Online","player_position": "Goalkeeper"|"Defender"|"Midfielder"|"Winger"|"Forward","priority": "normal"|"important"|"urgent","session_status": "upcoming"|"completed"|"cancelled","skill_key": "first-touch"|"passing"|"dribbling"|"shooting"|"fitness"|"teamwork"|"discipline","squad_status": "open"|"full"|"paused","video_category": "Technical"|"Tactical"|"Fitness"|"Recovery"|"Nutrition"|"Coach Talks","video_progress_status": "not-started"|"in-progress"|"completed"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "age_category": ["U10", "U13", "U15"],"announcement_audience": ["all-players", "squads", "coaches"],"announcement_type": ["Match", "Camp", "Holiday", "Schedule Change", "Academy Event", "General Notice", "Payment Reminder"],"app_role": ["owner", "admin", "coach", "parent"],"approval_kind": ["enrolment", "squad-transfer", "fee-concession", "coach-leave"],"approval_state": ["pending", "approved", "declined"],"assessment_mode": ["quick-feedback", "full-assessment"],"attendance_mark": ["present", "absent", "late", "not-marked"],"coach_availability": ["available", "on-leave"],"coach_engagement": ["Full-time", "Part-time", "Guest"],"dominant_foot": ["Right", "Left", "Both", "Not recorded"],"enrolment_status": ["trial", "active", "paused", "left"],"expense_category": ["Coach Salary", "Ground Rent", "Equipment", "Transportation", "Tournament", "Events", "Marketing", "Maintenance", "Office", "Other"],"income_category": ["Camp Fees", "Tournament Fees", "Sponsorship", "Merchandise", "Other"],"payment_method": ["Cash", "Bank Transfer", "UPI", "Online"],"player_position": ["Goalkeeper", "Defender", "Midfielder", "Winger", "Forward"],"priority": ["normal", "important", "urgent"],"session_status": ["upcoming", "completed", "cancelled"],"skill_key": ["first-touch", "passing", "dribbling", "shooting", "fitness", "teamwork", "discipline"],"squad_status": ["open", "full", "paused"],"video_category": ["Technical", "Tactical", "Fitness", "Recovery", "Nutrition", "Coach Talks"],"video_progress_status": ["not-started", "in-progress", "completed"]
          }
        }
} as const
