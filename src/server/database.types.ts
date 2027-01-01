
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "animal_altars": {
                  Row: {
                    "animal_id": string,"candles": number,"candles_lit_at": string | null,"created_at": string,"details": (string)[],"flowers": string | null,"toys": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"candles"?: number,"candles_lit_at"?: string | null,"created_at"?: string,"details"?: (string)[],"flowers"?: string | null,"toys"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "animal_id"?: string,"candles"?: number,"candles_lit_at"?: string | null,"created_at"?: string,"details"?: (string)[],"flowers"?: string | null,"toys"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_altars_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: true
      referencedRelation: "animals"
      referencedColumns: ["id"]
    }
                  ]
                },"animal_care_answers": {
                  Row: {
                    "animal_id": string,"answer": Database["public"]['Enums']["care_answer"],"answered_at": string,"item": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"answer": Database["public"]['Enums']["care_answer"],"answered_at"?: string,"item": string
                  }
                  Update: {
                    "animal_id"?: string,"answer"?: Database["public"]['Enums']["care_answer"],"answered_at"?: string,"item"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_care_answers_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    }
                  ]
                },"animal_care_profiles": {
                  Row: {
                    "animal_id": string,"size": string | null,"traits": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"size"?: string | null,"traits"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "animal_id"?: string,"size"?: string | null,"traits"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_care_profiles_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: true
      referencedRelation: "animals"
      referencedColumns: ["id"]
    }
                  ]
                },"animal_conditions": {
                  Row: {
                    "animal_id": string,"created_at": string,"created_by": string,"id": string,"kind": Database["public"]['Enums']["condition_kind"],"name": string,"note": string | null,"on_medication": boolean,"resolved": boolean,"since_on": string | null,"since_precision": Database["public"]['Enums']["date_precision"] | null,"status": Database["public"]['Enums']["record_status"],"suspected": boolean,"updated_at": string,"veterinarian_name": string | null,"visit_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"created_by": string,"id"?: string,"kind": Database["public"]['Enums']["condition_kind"],"name": string,"note"?: string | null,"on_medication"?: boolean,"resolved"?: boolean,"since_on"?: string | null,"since_precision"?: Database["public"]['Enums']["date_precision"] | null,"status"?: Database["public"]['Enums']["record_status"],"suspected"?: boolean,"updated_at"?: string,"veterinarian_name"?: string | null,"visit_id"?: string | null
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["condition_kind"],"name"?: string,"note"?: string | null,"on_medication"?: boolean,"resolved"?: boolean,"since_on"?: string | null,"since_precision"?: Database["public"]['Enums']["date_precision"] | null,"status"?: Database["public"]['Enums']["record_status"],"suspected"?: boolean,"updated_at"?: string,"veterinarian_name"?: string | null,"visit_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_conditions_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animal_conditions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animal_conditions_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    }
                  ]
                },"animal_document_files": {
                  Row: {
                    "bytes": number,"created_at": string,"document_id": string,"id": string,"is_pdf": boolean,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bytes": number,"created_at"?: string,"document_id": string,"id": string,"is_pdf": boolean,"position": number
                  }
                  Update: {
                    "bytes"?: number,"created_at"?: string,"document_id"?: string,"id"?: string,"is_pdf"?: boolean,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_document_files_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "animal_documents"
      referencedColumns: ["id"]
    }
                  ]
                },"animal_documents": {
                  Row: {
                    "animal_id": string,"created_at": string,"created_by": string,"id": string,"issued_on": string | null,"issued_precision": Database["public"]['Enums']["date_precision"] | null,"kind": Database["public"]['Enums']["document_kind"],"provider": string | null,"record_id": string | null,"title": string | null,"treatment_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"created_by": string,"id"?: string,"issued_on"?: string | null,"issued_precision"?: Database["public"]['Enums']["date_precision"] | null,"kind": Database["public"]['Enums']["document_kind"],"provider"?: string | null,"record_id"?: string | null,"title"?: string | null,"treatment_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"issued_on"?: string | null,"issued_precision"?: Database["public"]['Enums']["date_precision"] | null,"kind"?: Database["public"]['Enums']["document_kind"],"provider"?: string | null,"record_id"?: string | null,"title"?: string | null,"treatment_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_documents_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animal_documents_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animal_documents_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animal_documents_treatment_id_fkey"
      columns: ["treatment_id"]
isOneToOne: false
      referencedRelation: "treatments"
      referencedColumns: ["id"]
    }
                  ]
                },"animal_emergency_contacts": {
                  Row: {
                    "animal_id": string,"name": string,"phone": string,"position": number,"relation": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"name": string,"phone": string,"position": number,"relation"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "animal_id"?: string,"name"?: string,"phone"?: string,"position"?: number,"relation"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_emergency_contacts_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    }
                  ]
                },"animal_photos": {
                  Row: {
                    "animal_id": string,"created_at": string,"created_by": string | null,"diary_only": boolean,"id": string,"milestone": Database["public"]['Enums']["photo_milestone"] | null,"milestone_cover": boolean,"milestone_number": number | null,"taken_on": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"created_by"?: string | null,"diary_only"?: boolean,"id": string,"milestone"?: Database["public"]['Enums']["photo_milestone"] | null,"milestone_cover"?: boolean,"milestone_number"?: number | null,"taken_on"?: string | null
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"created_by"?: string | null,"diary_only"?: boolean,"id"?: string,"milestone"?: Database["public"]['Enums']["photo_milestone"] | null,"milestone_cover"?: boolean,"milestone_number"?: number | null,"taken_on"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_photos_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animal_photos_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                },"animal_veterinarians": {
                  Row: {
                    "animal_id": string,"created_at": string,"party_id": string,"veterinarian_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"party_id": string,"veterinarian_id": string
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"party_id"?: string,"veterinarian_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_veterinarians_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animal_veterinarians_own"
      columns: ["veterinarian_id","party_id"]
isOneToOne: false
      referencedRelation: "veterinarians"
      referencedColumns: ["id","party_id"]
    }
                  ]
                },"animals": {
                  Row: {
                    "archived_at": string | null,"arrived_on": string | null,"birth_date": string | null,"birth_date_precision": Database["public"]['Enums']["date_precision"] | null,"breed": string | null,"celebrate_months": boolean,"color": string | null,"created_at": string,"created_by": string,"deceased_on": string | null,"deceased_precision": Database["public"]['Enums']["date_precision"] | null,"distinguishing_marks": string | null,"farewell_words": string | null,"handling_notes": string | null,"health_alerts": string | null,"id": string,"looks_like": string | null,"microchip": string | null,"name": string,"no_conditions_on": string | null,"photo_path": string | null,"schema_version": number,"sex": Database["public"]['Enums']["animal_sex"] | null,"status": Database["public"]['Enums']["animal_status"],"sterilized": Database["public"]['Enums']["tri_state"] | null,"taxon_certainty": Database["public"]['Enums']["taxon_certainty"],"taxon_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"arrived_on"?: string | null,"birth_date"?: string | null,"birth_date_precision"?: Database["public"]['Enums']["date_precision"] | null,"breed"?: string | null,"celebrate_months"?: boolean,"color"?: string | null,"created_at"?: string,"created_by": string,"deceased_on"?: string | null,"deceased_precision"?: Database["public"]['Enums']["date_precision"] | null,"distinguishing_marks"?: string | null,"farewell_words"?: string | null,"handling_notes"?: string | null,"health_alerts"?: string | null,"id"?: string,"looks_like"?: string | null,"microchip"?: string | null,"name": string,"no_conditions_on"?: string | null,"photo_path"?: string | null,"schema_version"?: number,"sex"?: Database["public"]['Enums']["animal_sex"] | null,"status"?: Database["public"]['Enums']["animal_status"],"sterilized"?: Database["public"]['Enums']["tri_state"] | null,"taxon_certainty"?: Database["public"]['Enums']["taxon_certainty"],"taxon_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"arrived_on"?: string | null,"birth_date"?: string | null,"birth_date_precision"?: Database["public"]['Enums']["date_precision"] | null,"breed"?: string | null,"celebrate_months"?: boolean,"color"?: string | null,"created_at"?: string,"created_by"?: string,"deceased_on"?: string | null,"deceased_precision"?: Database["public"]['Enums']["date_precision"] | null,"distinguishing_marks"?: string | null,"farewell_words"?: string | null,"handling_notes"?: string | null,"health_alerts"?: string | null,"id"?: string,"looks_like"?: string | null,"microchip"?: string | null,"name"?: string,"no_conditions_on"?: string | null,"photo_path"?: string | null,"schema_version"?: number,"sex"?: Database["public"]['Enums']["animal_sex"] | null,"status"?: Database["public"]['Enums']["animal_status"],"sterilized"?: Database["public"]['Enums']["tri_state"] | null,"taxon_certainty"?: Database["public"]['Enums']["taxon_certainty"],"taxon_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "animals_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animals_taxon_id_fkey"
      columns: ["taxon_id"]
isOneToOne: false
      referencedRelation: "taxa"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animals_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                },"appointments": {
                  Row: {
                    "animal_id": string,"closed_at": string | null,"created_at": string,"created_by": string,"detail": string | null,"from_visit_id": string | null,"id": string,"note_ids": (string)[],"questions": (string)[],"reason": Database["public"]['Enums']["visit_reason"],"scheduled_on": string,"scheduled_time": string | null,"status": Database["public"]['Enums']["appointment_status"],"stopped_by_farewell": boolean,"time_zone": string,"updated_at": string,"version": number,"veterinarian_id": string | null,"veterinarian_name": string | null,"visit_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"closed_at"?: string | null,"created_at"?: string,"created_by": string,"detail"?: string | null,"from_visit_id"?: string | null,"id"?: string,"note_ids"?: (string)[],"questions"?: (string)[],"reason": Database["public"]['Enums']["visit_reason"],"scheduled_on": string,"scheduled_time"?: string | null,"status"?: Database["public"]['Enums']["appointment_status"],"stopped_by_farewell"?: boolean,"time_zone": string,"updated_at"?: string,"version"?: number,"veterinarian_id"?: string | null,"veterinarian_name"?: string | null,"visit_id"?: string | null
                  }
                  Update: {
                    "animal_id"?: string,"closed_at"?: string | null,"created_at"?: string,"created_by"?: string,"detail"?: string | null,"from_visit_id"?: string | null,"id"?: string,"note_ids"?: (string)[],"questions"?: (string)[],"reason"?: Database["public"]['Enums']["visit_reason"],"scheduled_on"?: string,"scheduled_time"?: string | null,"status"?: Database["public"]['Enums']["appointment_status"],"stopped_by_farewell"?: boolean,"time_zone"?: string,"updated_at"?: string,"version"?: number,"veterinarian_id"?: string | null,"veterinarian_name"?: string | null,"visit_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointments_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_from_visit_id_fkey"
      columns: ["from_visit_id"]
isOneToOne: false
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_veterinarian_id_fkey"
      columns: ["veterinarian_id"]
isOneToOne: false
      referencedRelation: "veterinarians"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: true
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    }
                  ]
                },"bonds": {
                  Row: {
                    "animal_id": string,"created_at": string,"created_by": string | null,"end_reason": string | null,"ends_at": string | null,"expires_at": string | null,"id": string,"kind": Database["public"]['Enums']["bond_kind"],"origin": Database["public"]['Enums']["bond_origin"],"party_id": string,"starts_at": string,"status": Database["public"]['Enums']["bond_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"created_by"?: string | null,"end_reason"?: string | null,"ends_at"?: string | null,"expires_at"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["bond_kind"],"origin": Database["public"]['Enums']["bond_origin"],"party_id": string,"starts_at"?: string,"status": Database["public"]['Enums']["bond_status"]
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"created_by"?: string | null,"end_reason"?: string | null,"ends_at"?: string | null,"expires_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["bond_kind"],"origin"?: Database["public"]['Enums']["bond_origin"],"party_id"?: string,"starts_at"?: string,"status"?: Database["public"]['Enums']["bond_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "bonds_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bonds_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bonds_party_id_fkey"
      columns: ["party_id"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                },"care_groups": {
                  Row: {
                    "name_es": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "name_es": string,"slug": string,"sort_order": number
                  }
                  Update: {
                    "name_es"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"diary_entries": {
                  Row: {
                    "animal_id": string,"created_at": string,"created_by": string,"id": string,"mood": Database["public"]['Enums']["diary_mood"] | null,"note": string | null,"occurred_at": string,"photo_id": string | null,"signs": (string)[],"status": Database["public"]['Enums']["record_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"created_by": string,"id"?: string,"mood"?: Database["public"]['Enums']["diary_mood"] | null,"note"?: string | null,"occurred_at": string,"photo_id"?: string | null,"signs"?: (string)[],"status"?: Database["public"]['Enums']["record_status"],"updated_at"?: string
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"mood"?: Database["public"]['Enums']["diary_mood"] | null,"note"?: string | null,"occurred_at"?: string,"photo_id"?: string | null,"signs"?: (string)[],"status"?: Database["public"]['Enums']["record_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "diary_entries_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diary_entries_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diary_entries_photo_id_fkey"
      columns: ["photo_id"]
isOneToOne: false
      referencedRelation: "animal_photos"
      referencedColumns: ["id"]
    }
                  ]
                },"feeding_marks": {
                  Row: {
                    "at_time": string,"day": string,"marked_at": string,"marked_by": string,"plan_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at_time": string,"day": string,"marked_at"?: string,"marked_by": string,"plan_id": string
                  }
                  Update: {
                    "at_time"?: string,"day"?: string,"marked_at"?: string,"marked_by"?: string,"plan_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feeding_marks_marked_by_fkey"
      columns: ["marked_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feeding_marks_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "feeding_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"feeding_plans": {
                  Row: {
                    "animal_id": string,"avoid": (string)[],"by_vet": boolean,"change_reason": string | null,"created_at": string,"created_by": string,"ended_on": string | null,"food": string,"id": string,"kind": Database["public"]['Enums']["food_kind"],"mixed_with": (Database["public"]['Enums']["food_kind"])[],"portion": string | null,"remind": boolean,"started_on": string | null,"status": Database["public"]['Enums']["record_status"],"times": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"avoid"?: (string)[],"by_vet"?: boolean,"change_reason"?: string | null,"created_at"?: string,"created_by": string,"ended_on"?: string | null,"food": string,"id"?: string,"kind": Database["public"]['Enums']["food_kind"],"mixed_with"?: (Database["public"]['Enums']["food_kind"])[],"portion"?: string | null,"remind"?: boolean,"started_on"?: string | null,"status"?: Database["public"]['Enums']["record_status"],"times"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "animal_id"?: string,"avoid"?: (string)[],"by_vet"?: boolean,"change_reason"?: string | null,"created_at"?: string,"created_by"?: string,"ended_on"?: string | null,"food"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["food_kind"],"mixed_with"?: (Database["public"]['Enums']["food_kind"])[],"portion"?: string | null,"remind"?: boolean,"started_on"?: string | null,"status"?: Database["public"]['Enums']["record_status"],"times"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feeding_plans_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feeding_plans_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                },"health_record_parasites": {
                  Row: {
                    "form": string,"lasts": string | null,"product": string | null,"record_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "form": string,"lasts"?: string | null,"product"?: string | null,"record_id": string
                  }
                  Update: {
                    "form"?: string,"lasts"?: string | null,"product"?: string | null,"record_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_record_parasites_record_id_fkey"
      columns: ["record_id"]
isOneToOne: true
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    }
                  ]
                },"health_record_protections": {
                  Row: {
                    "next_due_on": string | null,"next_due_suggested": boolean,"record_id": string,"target": string
                  }
                  ComputedFields: never
                  Insert: {
                    "next_due_on"?: string | null,"next_due_suggested"?: boolean,"record_id": string,"target": string
                  }
                  Update: {
                    "next_due_on"?: string | null,"next_due_suggested"?: boolean,"record_id"?: string,"target"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_record_protections_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "health_record_parasites"
      referencedColumns: ["record_id"]
    }
                  ]
                },"health_record_vaccines": {
                  Row: {
                    "administered_by": string | null,"components": (string)[] | null,"next_due_on": string | null,"next_due_suggested": boolean,"record_id": string,"vaccine_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "administered_by"?: string | null,"components"?: (string)[] | null,"next_due_on"?: string | null,"next_due_suggested"?: boolean,"record_id": string,"vaccine_name": string
                  }
                  Update: {
                    "administered_by"?: string | null,"components"?: (string)[] | null,"next_due_on"?: string | null,"next_due_suggested"?: boolean,"record_id"?: string,"vaccine_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_record_vaccines_record_id_fkey"
      columns: ["record_id"]
isOneToOne: true
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    }
                  ]
                },"health_record_versions": {
                  Row: {
                    "data": NonNullable<Json>,"id": string,"record_id": string,"replaced_at": string,"replaced_by": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "data": NonNullable<Json>,"id"?: string,"record_id": string,"replaced_at"?: string,"replaced_by": string,"version": number
                  }
                  Update: {
                    "data"?: NonNullable<Json>,"id"?: string,"record_id"?: string,"replaced_at"?: string,"replaced_by"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_record_versions_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "health_record_versions_replaced_by_fkey"
      columns: ["replaced_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                },"health_record_visits": {
                  Row: {
                    "answers": (string)[],"attended_by": string | null,"detail": string | null,"instructions": string | null,"questions": (string)[],"reason": Database["public"]['Enums']["visit_reason"],"record_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answers"?: (string)[],"attended_by"?: string | null,"detail"?: string | null,"instructions"?: string | null,"questions"?: (string)[],"reason": Database["public"]['Enums']["visit_reason"],"record_id": string
                  }
                  Update: {
                    "answers"?: (string)[],"attended_by"?: string | null,"detail"?: string | null,"instructions"?: string | null,"questions"?: (string)[],"reason"?: Database["public"]['Enums']["visit_reason"],"record_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_record_visits_record_id_fkey"
      columns: ["record_id"]
isOneToOne: true
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    }
                  ]
                },"health_record_weights": {
                  Row: {
                    "grams": number | null,"method": Database["public"]['Enums']["weight_method"],"record_id": string,"unit": Database["public"]['Enums']["weight_unit"],"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "grams"?: never,"method": Database["public"]['Enums']["weight_method"],"record_id": string,"unit": Database["public"]['Enums']["weight_unit"],"value": number
                  }
                  Update: {
                    "grams"?: never,"method"?: Database["public"]['Enums']["weight_method"],"record_id"?: string,"unit"?: Database["public"]['Enums']["weight_unit"],"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_record_weights_record_id_fkey"
      columns: ["record_id"]
isOneToOne: true
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    }
                  ]
                },"health_records": {
                  Row: {
                    "animal_id": string,"created_at": string,"created_by": string,"id": string,"kind": Database["public"]['Enums']["health_record_kind"],"note": string | null,"occurred_on": string,"occurred_precision": Database["public"]['Enums']["date_precision"],"schema_version": number,"source": Database["public"]['Enums']["record_source"],"status": Database["public"]['Enums']["record_status"],"updated_at": string,"updated_by": string | null,"validated_by": string | null,"version": number,"visit_id": string | null,"void_note": string | null,"void_reason": Database["public"]['Enums']["void_reason"] | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"created_by": string,"id"?: string,"kind": Database["public"]['Enums']["health_record_kind"],"note"?: string | null,"occurred_on": string,"occurred_precision": Database["public"]['Enums']["date_precision"],"schema_version"?: number,"source"?: Database["public"]['Enums']["record_source"],"status"?: Database["public"]['Enums']["record_status"],"updated_at"?: string,"updated_by"?: string | null,"validated_by"?: string | null,"version"?: number,"visit_id"?: string | null,"void_note"?: string | null,"void_reason"?: Database["public"]['Enums']["void_reason"] | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["health_record_kind"],"note"?: string | null,"occurred_on"?: string,"occurred_precision"?: Database["public"]['Enums']["date_precision"],"schema_version"?: number,"source"?: Database["public"]['Enums']["record_source"],"status"?: Database["public"]['Enums']["record_status"],"updated_at"?: string,"updated_by"?: string | null,"validated_by"?: string | null,"version"?: number,"visit_id"?: string | null,"void_note"?: string | null,"void_reason"?: Database["public"]['Enums']["void_reason"] | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_records_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "health_records_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "health_records_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "health_records_validated_by_fkey"
      columns: ["validated_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "health_records_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "health_records_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                },"parties": {
                  Row: {
                    "color_theme": string,"created_at": string,"display_name": string | null,"id": string,"kind": Database["public"]['Enums']["party_kind"],"locale": string,"photo_path": string | null,"show_animations": boolean | null,"show_celebrations": boolean,"show_remembrances": boolean,"time_zone": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "color_theme"?: string,"created_at"?: string,"display_name"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["party_kind"],"locale"?: string,"photo_path"?: string | null,"show_animations"?: boolean | null,"show_celebrations"?: boolean,"show_remembrances"?: boolean,"time_zone"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "color_theme"?: string,"created_at"?: string,"display_name"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["party_kind"],"locale"?: string,"photo_path"?: string | null,"show_animations"?: boolean | null,"show_celebrations"?: boolean,"show_remembrances"?: boolean,"time_zone"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"reminder_states": {
                  Row: {
                    "archived_at": string | null,"dismissed_at": string | null,"dose_id": string | null,"due_on": string | null,"id": string,"party_id": string,"read_at": string | null,"record_id": string | null,"snoozed_until": string | null,"target": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"dismissed_at"?: string | null,"dose_id"?: string | null,"due_on"?: string | null,"id"?: string,"party_id": string,"read_at"?: string | null,"record_id"?: string | null,"snoozed_until"?: string | null,"target"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"dismissed_at"?: string | null,"dose_id"?: string | null,"due_on"?: string | null,"id"?: string,"party_id"?: string,"read_at"?: string | null,"record_id"?: string | null,"snoozed_until"?: string | null,"target"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminder_states_dose_id_fkey"
      columns: ["dose_id"]
isOneToOne: false
      referencedRelation: "treatment_doses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminder_states_party_id_fkey"
      columns: ["party_id"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminder_states_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    }
                  ]
                },"routine_animals": {
                  Row: {
                    "animal_id": string,"routine_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"routine_id": string
                  }
                  Update: {
                    "animal_id"?: string,"routine_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "routine_animals_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "routine_animals_routine_id_fkey"
      columns: ["routine_id"]
isOneToOne: false
      referencedRelation: "routines"
      referencedColumns: ["id"]
    }
                  ]
                },"routine_marks": {
                  Row: {
                    "day": string,"marked_at": string,"marked_by": string,"moment": string,"routine_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"marked_at"?: string,"marked_by": string,"moment"?: string,"routine_id": string
                  }
                  Update: {
                    "day"?: string,"marked_at"?: string,"marked_by"?: string,"moment"?: string,"routine_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "routine_marks_marked_by_fkey"
      columns: ["marked_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "routine_marks_routine_id_fkey"
      columns: ["routine_id"]
isOneToOne: false
      referencedRelation: "routines"
      referencedColumns: ["id"]
    }
                  ]
                },"routines": {
                  Row: {
                    "at_time": string | null,"at_times": (string)[],"created_at": string,"created_by": string,"every_count": number | null,"every_unit": Database["public"]['Enums']["routine_unit"] | null,"id": string,"kind": string,"last_done_on": string | null,"name": string | null,"remind": boolean,"schedule": Database["public"]['Enums']["routine_schedule"],"starts_on": string,"status": Database["public"]['Enums']["record_status"],"updated_at": string,"weekdays": (number)[] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "at_time"?: string | null,"at_times"?: (string)[],"created_at"?: string,"created_by": string,"every_count"?: number | null,"every_unit"?: Database["public"]['Enums']["routine_unit"] | null,"id"?: string,"kind": string,"last_done_on"?: string | null,"name"?: string | null,"remind"?: boolean,"schedule": Database["public"]['Enums']["routine_schedule"],"starts_on": string,"status"?: Database["public"]['Enums']["record_status"],"updated_at"?: string,"weekdays"?: (number)[] | null
                  }
                  Update: {
                    "at_time"?: string | null,"at_times"?: (string)[],"created_at"?: string,"created_by"?: string,"every_count"?: number | null,"every_unit"?: Database["public"]['Enums']["routine_unit"] | null,"id"?: string,"kind"?: string,"last_done_on"?: string | null,"name"?: string | null,"remind"?: boolean,"schedule"?: Database["public"]['Enums']["routine_schedule"],"starts_on"?: string,"status"?: Database["public"]['Enums']["record_status"],"updated_at"?: string,"weekdays"?: (number)[] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "routines_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                },"taxa": {
                  Row: {
                    "care_group": string,"catalog_version": number,"common_name_es": string,"id": string,"is_quick_pick": boolean,"parent_id": string | null,"rank": Database["public"]['Enums']["taxon_rank"],"scientific_name": string | null,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "care_group": string,"catalog_version"?: number,"common_name_es": string,"id"?: string,"is_quick_pick"?: boolean,"parent_id"?: string | null,"rank": Database["public"]['Enums']["taxon_rank"],"scientific_name"?: string | null,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "care_group"?: string,"catalog_version"?: number,"common_name_es"?: string,"id"?: string,"is_quick_pick"?: boolean,"parent_id"?: string | null,"rank"?: Database["public"]['Enums']["taxon_rank"],"scientific_name"?: string | null,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "taxa_care_group_fkey"
      columns: ["care_group"]
isOneToOne: false
      referencedRelation: "care_groups"
      referencedColumns: ["slug"]
    },{
      foreignKeyName: "taxa_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "taxa"
      referencedColumns: ["id"]
    }
                  ]
                },"treatment_dose_versions": {
                  Row: {
                    "data": NonNullable<Json>,"dose_id": string,"id": string,"replaced_at": string,"replaced_by": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "data": NonNullable<Json>,"dose_id": string,"id"?: string,"replaced_at"?: string,"replaced_by": string,"version": number
                  }
                  Update: {
                    "data"?: NonNullable<Json>,"dose_id"?: string,"id"?: string,"replaced_at"?: string,"replaced_by"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "treatment_dose_versions_dose_id_fkey"
      columns: ["dose_id"]
isOneToOne: false
      referencedRelation: "treatment_doses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "treatment_dose_versions_replaced_by_fkey"
      columns: ["replaced_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                },"treatment_doses": {
                  Row: {
                    "animal_id": string,"extra": boolean,"given_at": string | null,"id": string,"marked_at": string | null,"marked_by": string | null,"note": string | null,"scheduled_at": string,"skip_reason": Database["public"]['Enums']["dose_skip_reason"] | null,"status": Database["public"]['Enums']["dose_status"],"treatment_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"extra"?: boolean,"given_at"?: string | null,"id"?: string,"marked_at"?: string | null,"marked_by"?: string | null,"note"?: string | null,"scheduled_at": string,"skip_reason"?: Database["public"]['Enums']["dose_skip_reason"] | null,"status"?: Database["public"]['Enums']["dose_status"],"treatment_id": string,"version"?: number
                  }
                  Update: {
                    "animal_id"?: string,"extra"?: boolean,"given_at"?: string | null,"id"?: string,"marked_at"?: string | null,"marked_by"?: string | null,"note"?: string | null,"scheduled_at"?: string,"skip_reason"?: Database["public"]['Enums']["dose_skip_reason"] | null,"status"?: Database["public"]['Enums']["dose_status"],"treatment_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "treatment_doses_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "treatment_doses_marked_by_fkey"
      columns: ["marked_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "treatment_doses_treatment_id_fkey"
      columns: ["treatment_id"]
isOneToOne: false
      referencedRelation: "treatments"
      referencedColumns: ["id"]
    }
                  ]
                },"treatments": {
                  Row: {
                    "animal_id": string,"created_at": string,"created_by": string,"day_step": number,"dose_amount": number,"dose_count": number,"dose_unit": Database["public"]['Enums']["dose_unit"],"dose_unit_other": string | null,"duration_days": number | null,"ends_before_local": string,"finished_at": string | null,"finished_by": string | null,"id": string,"instructions": string | null,"interval_hours": number | null,"medication": string,"prescribed_by": string | null,"route": Database["public"]['Enums']["administration_route"] | null,"schedule": Database["public"]['Enums']["treatment_schedule"],"source": Database["public"]['Enums']["record_source"],"starts_at_local": string,"status": Database["public"]['Enums']["treatment_status"],"stopped_by_farewell": boolean,"time_zone": string,"times": (string)[],"updated_at": string,"visit_id": string | null,"void_note": string | null,"void_reason": Database["public"]['Enums']["void_reason"] | null,"voided_at": string | null,"voided_by": string | null,"weekdays": (number)[] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"created_by": string,"day_step"?: number,"dose_amount": number,"dose_count": number,"dose_unit": Database["public"]['Enums']["dose_unit"],"dose_unit_other"?: string | null,"duration_days"?: number | null,"ends_before_local": string,"finished_at"?: string | null,"finished_by"?: string | null,"id"?: string,"instructions"?: string | null,"interval_hours"?: number | null,"medication": string,"prescribed_by"?: string | null,"route"?: Database["public"]['Enums']["administration_route"] | null,"schedule": Database["public"]['Enums']["treatment_schedule"],"source"?: Database["public"]['Enums']["record_source"],"starts_at_local": string,"status"?: Database["public"]['Enums']["treatment_status"],"stopped_by_farewell"?: boolean,"time_zone": string,"times": (string)[],"updated_at"?: string,"visit_id"?: string | null,"void_note"?: string | null,"void_reason"?: Database["public"]['Enums']["void_reason"] | null,"voided_at"?: string | null,"voided_by"?: string | null,"weekdays"?: (number)[] | null
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"created_by"?: string,"day_step"?: number,"dose_amount"?: number,"dose_count"?: number,"dose_unit"?: Database["public"]['Enums']["dose_unit"],"dose_unit_other"?: string | null,"duration_days"?: number | null,"ends_before_local"?: string,"finished_at"?: string | null,"finished_by"?: string | null,"id"?: string,"instructions"?: string | null,"interval_hours"?: number | null,"medication"?: string,"prescribed_by"?: string | null,"route"?: Database["public"]['Enums']["administration_route"] | null,"schedule"?: Database["public"]['Enums']["treatment_schedule"],"source"?: Database["public"]['Enums']["record_source"],"starts_at_local"?: string,"status"?: Database["public"]['Enums']["treatment_status"],"stopped_by_farewell"?: boolean,"time_zone"?: string,"times"?: (string)[],"updated_at"?: string,"visit_id"?: string | null,"void_note"?: string | null,"void_reason"?: Database["public"]['Enums']["void_reason"] | null,"voided_at"?: string | null,"voided_by"?: string | null,"weekdays"?: (number)[] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "treatments_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "treatments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "treatments_finished_by_fkey"
      columns: ["finished_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "treatments_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "health_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "treatments_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                },"veterinarians": {
                  Row: {
                    "address": string | null,"clinic": string | null,"created_at": string,"handles_emergencies": boolean,"hours": string | null,"id": string,"name": string,"party_id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"clinic"?: string | null,"created_at"?: string,"handles_emergencies"?: boolean,"hours"?: string | null,"id"?: string,"name": string,"party_id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"clinic"?: string | null,"created_at"?: string,"handles_emergencies"?: boolean,"hours"?: string | null,"id"?: string,"name"?: string,"party_id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "veterinarians_party_id_fkey"
      columns: ["party_id"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                },"walk_animals": {
                  Row: {
                    "animal_id": string,"walk_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"walk_id": string
                  }
                  Update: {
                    "animal_id"?: string,"walk_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "walk_animals_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walk_animals_walk_id_fkey"
      columns: ["walk_id"]
isOneToOne: false
      referencedRelation: "walks"
      referencedColumns: ["id"]
    }
                  ]
                },"walks": {
                  Row: {
                    "created_at": string,"created_by": string,"distance_meters": number | null,"duration_seconds": number,"id": string,"started_at": string,"status": Database["public"]['Enums']["record_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"distance_meters"?: number | null,"duration_seconds": number,"id": string,"started_at": string,"status"?: Database["public"]['Enums']["record_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"distance_meters"?: number | null,"duration_seconds"?: number,"id"?: string,"started_at"?: string,"status"?: Database["public"]['Enums']["record_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "walks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_animal_photo":
{ Args: { "p_animal_id": string,"p_main"?: boolean,"p_milestone"?: Database["public"]['Enums']["photo_milestone"],"p_milestone_number"?: number,"p_photo_id": string,"p_replaces"?: string,"p_taken_on"?: string }; Returns: undefined
                           },
"add_document":
{ Args: { "p_animal_id": string,"p_files": (string)[],"p_issued_on"?: string,"p_issued_precision"?: Database["public"]['Enums']["date_precision"],"p_kind": Database["public"]['Enums']["document_kind"],"p_provider"?: string,"p_record_id"?: string,"p_title"?: string,"p_treatment_id"?: string }; Returns: string
                           },
"add_document_files":
{ Args: { "p_document_id": string,"p_files": (string)[] }; Returns: undefined
                           },
"answer_care":
{ Args: { "p_animal_id": string,"p_answer"?: Database["public"]['Enums']["care_answer"],"p_item": string }; Returns: undefined
                           },
"archive_animal":
{ Args: { "p_animal_id": string }; Returns: undefined
                           },
"cancel_appointment":
{ Args: { "p_appointment_id": string,"p_missed"?: boolean }; Returns: undefined
                           },
"change_feeding":
{ Args: { "p_animal_id": string,"p_input": Json }; Returns: string
                           },
"check_my_account_deletion":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"correct_dose":
{ Args: { "p_dose_id": string,"p_given_at"?: string,"p_note"?: string,"p_skip_reason"?: Database["public"]['Enums']["dose_skip_reason"],"p_status": Database["public"]['Enums']["dose_status"] }; Returns: undefined
                           },
"correct_health":
{ Args: { "p_details"?: Json,"p_note"?: string,"p_occurred_on": string,"p_occurred_precision"?: Database["public"]['Enums']["date_precision"],"p_record_id": string }; Returns: undefined
                           },
"correct_visit":
{ Args: { "p_details": Json,"p_occurred_on": string,"p_occurred_precision"?: Database["public"]['Enums']["date_precision"],"p_visit_id": string }; Returns: undefined
                           },
"create_animal":
{ Args: { "p_birth_date"?: string,"p_birth_date_precision"?: Database["public"]['Enums']["date_precision"],"p_breed"?: string,"p_color"?: string,"p_distinguishing_marks"?: string,"p_looks_like"?: string,"p_microchip"?: string,"p_name": string,"p_sex"?: Database["public"]['Enums']["animal_sex"],"p_sterilized"?: Database["public"]['Enums']["tri_state"],"p_taxon_certainty"?: Database["public"]['Enums']["taxon_certainty"],"p_taxon_id": string }; Returns: string
                           },
"create_treatment":
{ Args: { "p_animal_id": string,"p_input": Json }; Returns: string
                           },
"declare_no_conditions":
{ Args: { "p_animal_id": string,"p_today": string }; Returns: undefined
                           },
"delete_animal_photo":
{ Args: { "p_animal_id": string,"p_photo_id": string }; Returns: undefined
                           },
"delete_document":
{ Args: { "p_document_id": string }; Returns: undefined
                           },
"delete_document_file":
{ Args: { "p_document_id": string,"p_file_id": string }; Returns: undefined
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_veterinarian":
{ Args: { "p_id": string }; Returns: undefined
                           },
"document_usage":
{ Args: Record<PropertyKey, never>; Returns: {
              "limit_bytes": number,"used_bytes": number
            }[]
                           },
"farewell_animal":
{ Args: { "p_animal_id": string,"p_deceased_on"?: string,"p_deceased_precision"?: Database["public"]['Enums']["date_precision"],"p_words"?: string }; Returns: undefined
                           },
"finish_treatment":
{ Args: { "p_treatment_id": string }; Returns: undefined
                           },
"light_altar_candles":
{ Args: { "p_animal_id": string }; Returns: undefined
                           },
"link_to_visit":
{ Args: { "p_record_id"?: string,"p_treatment_id"?: string,"p_visit_id": string }; Returns: undefined
                           },
"mark_dose":
{ Args: { "p_dose_id": string,"p_extra"?: boolean,"p_given_at"?: string,"p_note"?: string,"p_skip_reason"?: Database["public"]['Enums']["dose_skip_reason"],"p_status": Database["public"]['Enums']["dose_status"] }; Returns: string
                           },
"mark_meals":
{ Args: { "p_day": string,"p_done"?: boolean,"p_plan_ids": (string)[],"p_time": string }; Returns: undefined
                           },
"mark_routine":
{ Args: { "p_day": string,"p_done"?: boolean,"p_id": string,"p_moment"?: string }; Returns: undefined
                           },
"my_storage_files":
{ Args: Record<PropertyKey, never>; Returns: {
              "bucket": string,"bytes": number,"path": string
            }[]
                           },
"preview_treatment":
{ Args: { "p_animal_id": string,"p_input": Json }; Returns: {
              "scheduled_at": string
            }[]
                           },
"record_health":
{ Args: { "p_animal_id": string,"p_details"?: Json,"p_kind": Database["public"]['Enums']["health_record_kind"],"p_note"?: string,"p_occurred_on": string,"p_occurred_precision"?: Database["public"]['Enums']["date_precision"] }; Returns: string
                           },
"record_visit":
{ Args: { "p_animal_id": string,"p_appointment_id"?: string,"p_details": Json,"p_occurred_on"?: string,"p_occurred_precision"?: Database["public"]['Enums']["date_precision"] }; Returns: string
                           },
"remember_veterinarian":
{ Args: { "p_name": string }; Returns: string
                           },
"remove_altar":
{ Args: { "p_animal_id": string }; Returns: undefined
                           },
"restore_animal":
{ Args: { "p_animal_id": string }; Returns: undefined
                           },
"save_condition":
{ Args: { "p_animal_id": string,"p_id": string,"p_input": Json }; Returns: string
                           },
"save_diary_entry":
{ Args: { "p_animal_id": string,"p_id": string,"p_input": Json }; Returns: string
                           },
"save_feeding":
{ Args: { "p_animal_id": string,"p_input": Json }; Returns: string
                           },
"save_routine":
{ Args: { "p_animal_ids": (string)[],"p_id": string,"p_input": Json }; Returns: string
                           },
"save_veterinarian":
{ Args: { "p_animal_ids"?: (string)[],"p_id": string,"p_input": Json }; Returns: string
                           },
"save_walk":
{ Args: { "p_animal_ids": (string)[],"p_id": string,"p_input": Json }; Returns: undefined
                           },
"schedule_appointment":
{ Args: { "p_animal_id": string,"p_input": Json }; Returns: string
                           },
"set_altar":
{ Args: { "p_animal_id": string,"p_candles"?: number,"p_details"?: (string)[],"p_flowers"?: string,"p_toys"?: (string)[] }; Returns: undefined
                           },
"set_care_profile":
{ Args: { "p_animal_id": string,"p_size"?: string,"p_traits": (string)[] }; Returns: undefined
                           },
"set_emergency_contacts":
{ Args: { "p_animal_id": string,"p_contacts": Json }; Returns: undefined
                           },
"set_photo_cover":
{ Args: { "p_animal_id": string,"p_photo_id": string }; Returns: undefined
                           },
"set_photo_date":
{ Args: { "p_animal_id": string,"p_photo_id": string,"p_taken_on": string }; Returns: undefined
                           },
"set_photo_milestone":
{ Args: { "p_animal_id": string,"p_milestone"?: Database["public"]['Enums']["photo_milestone"],"p_milestone_number"?: number,"p_photo_id": string }; Returns: undefined
                           },
"set_reminder":
{ Args: { "p_action": string,"p_dose_ids"?: (string)[],"p_record_id"?: string,"p_targets"?: (string)[],"p_until"?: string }; Returns: undefined
                           },
"update_appointment":
{ Args: { "p_appointment_id": string,"p_input": Json }; Returns: undefined
                           },
"update_document":
{ Args: { "p_document_id": string,"p_issued_on"?: string,"p_issued_precision"?: Database["public"]['Enums']["date_precision"],"p_kind": Database["public"]['Enums']["document_kind"],"p_provider"?: string,"p_record_id"?: string,"p_title"?: string,"p_treatment_id"?: string }; Returns: undefined
                           },
"void_condition":
{ Args: { "p_id": string }; Returns: undefined
                           },
"void_diary_entry":
{ Args: { "p_id": string }; Returns: undefined
                           },
"void_feeding":
{ Args: { "p_id": string }; Returns: undefined
                           },
"void_health":
{ Args: { "p_note"?: string,"p_reason": Database["public"]['Enums']["void_reason"],"p_record_id": string }; Returns: undefined
                           },
"void_routine":
{ Args: { "p_id": string }; Returns: undefined
                           },
"void_treatment":
{ Args: { "p_note"?: string,"p_reason": Database["public"]['Enums']["void_reason"],"p_treatment_id": string }; Returns: undefined
                           },
"void_walk":
{ Args: { "p_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "administration_route": "oral"|"topical"|"ophthalmic"|"otic"|"injectable"|"other","animal_sex": "female"|"male"|"unknown","animal_status": "active"|"deceased"|"archived","appointment_status": "scheduled"|"completed"|"cancelled"|"missed","bond_kind": "tutor"|"co_tutor"|"caregiver"|"temporary_custody"|"rescuer"|"shelter"|"adopter","bond_origin": "creation"|"invitation"|"transfer"|"claim","bond_status": "proposed"|"active"|"disputed"|"ended","care_answer": "ask"|"done"|"declined","condition_kind": "condition"|"allergy"|"reaction"|"surgery","date_precision": "day"|"month"|"year","diary_mood": "usual"|"lively"|"low"|"off","document_kind": "vaccination_card"|"prescription"|"study"|"other","dose_skip_reason": "refused"|"forgot"|"vomited"|"other","dose_status": "pending"|"given"|"skipped"|"cancelled","dose_unit": "tablet"|"capsule"|"ml"|"drops"|"application"|"other","food_kind": "kibble"|"wet"|"homemade"|"raw"|"other","health_record_kind": "vaccine"|"weight"|"note"|"visit"|"parasite","party_kind": "person"|"organization","photo_milestone": "birthday"|"month"|"home","record_source": "tutor"|"co_tutor"|"caregiver"|"previous_tutor"|"organization"|"professional","record_status": "active"|"voided","routine_schedule": "daily"|"weekdays"|"every","routine_unit": "day"|"week"|"month","taxon_certainty": "certain"|"uncertain","taxon_rank": "kingdom"|"class"|"order"|"suborder"|"family"|"subfamily"|"genus"|"species"|"subspecies","treatment_schedule": "interval"|"times_per_day"|"weekdays","treatment_status": "active"|"finished"|"voided","tri_state": "yes"|"no"|"unknown","visit_reason": "checkup"|"vaccines"|"sick"|"follow_up"|"studies"|"surgery"|"other","void_reason": "wrong_animal"|"mistake"|"other","weight_method": "scale"|"vet"|"estimate","weight_unit": "kg"|"g"|"lb"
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
            "administration_route": ["oral", "topical", "ophthalmic", "otic", "injectable", "other"],"animal_sex": ["female", "male", "unknown"],"animal_status": ["active", "deceased", "archived"],"appointment_status": ["scheduled", "completed", "cancelled", "missed"],"bond_kind": ["tutor", "co_tutor", "caregiver", "temporary_custody", "rescuer", "shelter", "adopter"],"bond_origin": ["creation", "invitation", "transfer", "claim"],"bond_status": ["proposed", "active", "disputed", "ended"],"care_answer": ["ask", "done", "declined"],"condition_kind": ["condition", "allergy", "reaction", "surgery"],"date_precision": ["day", "month", "year"],"diary_mood": ["usual", "lively", "low", "off"],"document_kind": ["vaccination_card", "prescription", "study", "other"],"dose_skip_reason": ["refused", "forgot", "vomited", "other"],"dose_status": ["pending", "given", "skipped", "cancelled"],"dose_unit": ["tablet", "capsule", "ml", "drops", "application", "other"],"food_kind": ["kibble", "wet", "homemade", "raw", "other"],"health_record_kind": ["vaccine", "weight", "note", "visit", "parasite"],"party_kind": ["person", "organization"],"photo_milestone": ["birthday", "month", "home"],"record_source": ["tutor", "co_tutor", "caregiver", "previous_tutor", "organization", "professional"],"record_status": ["active", "voided"],"routine_schedule": ["daily", "weekdays", "every"],"routine_unit": ["day", "week", "month"],"taxon_certainty": ["certain", "uncertain"],"taxon_rank": ["kingdom", "class", "order", "suborder", "family", "subfamily", "genus", "species", "subspecies"],"treatment_schedule": ["interval", "times_per_day", "weekdays"],"treatment_status": ["active", "finished", "voided"],"tri_state": ["yes", "no", "unknown"],"visit_reason": ["checkup", "vaccines", "sick", "follow_up", "studies", "surgery", "other"],"void_reason": ["wrong_animal", "mistake", "other"],"weight_method": ["scale", "vet", "estimate"],"weight_unit": ["kg", "g", "lb"]
          }
        }
} as const
