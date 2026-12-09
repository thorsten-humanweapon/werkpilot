
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_log": {
                  Row: {
                    "action": string,"created_at": string,"diff": Json | null,"entity_id": string,"entity_type": string,"id": string,"user_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"diff"?: Json | null,"entity_id": string,"entity_type": string,"id"?: string,"user_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"diff"?: Json | null,"entity_id"?: string,"entity_type"?: string,"id"?: string,"user_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_log_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"asset_notes": {
                  Row: {
                    "asset_id": string,"body": string,"created_at": string,"created_by": string | null,"id": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"body": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "asset_id"?: string,"body"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "asset_notes_asset_id_workspace_id_fkey"
      columns: ["asset_id","workspace_id"]
isOneToOne: false
      referencedRelation: "asset_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "asset_notes_asset_id_workspace_id_fkey"
      columns: ["asset_id","workspace_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "asset_notes_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"asset_types": {
                  Row: {
                    "created_at": string,"created_by": string | null,"icon": string | null,"id": string,"name": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"icon"?: string | null,"id"?: string,"name": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"icon"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "asset_types_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"assets": {
                  Row: {
                    "asset_type_id": string | null,"category": Database["public"]['Enums']["asset_category"],"created_at": string,"created_by": string | null,"criticality": number,"custom_fields": NonNullable<Json>,"floorplan_image_url": string | null,"floorplan_x": number | null,"floorplan_y": number | null,"id": string,"image_url": string | null,"manufacturer": string | null,"model": string | null,"name": string,"number": string,"parent_id": string | null,"qr_token": string,"responsible_group_id": string | null,"search": unknown,"serial_number": string | null,"status": Database["public"]['Enums']["asset_status"],"updated_at": string,"workspace_id": string,"year_built": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_type_id"?: string | null,"category"?: Database["public"]['Enums']["asset_category"],"created_at"?: string,"created_by"?: string | null,"criticality"?: number,"custom_fields"?: NonNullable<Json>,"floorplan_image_url"?: string | null,"floorplan_x"?: number | null,"floorplan_y"?: number | null,"id"?: string,"image_url"?: string | null,"manufacturer"?: string | null,"model"?: string | null,"name": string,"number": string,"parent_id"?: string | null,"qr_token"?: string,"responsible_group_id"?: string | null,"search"?: never,"serial_number"?: string | null,"status"?: Database["public"]['Enums']["asset_status"],"updated_at"?: string,"workspace_id": string,"year_built"?: number | null
                  }
                  Update: {
                    "asset_type_id"?: string | null,"category"?: Database["public"]['Enums']["asset_category"],"created_at"?: string,"created_by"?: string | null,"criticality"?: number,"custom_fields"?: NonNullable<Json>,"floorplan_image_url"?: string | null,"floorplan_x"?: number | null,"floorplan_y"?: number | null,"id"?: string,"image_url"?: string | null,"manufacturer"?: string | null,"model"?: string | null,"name"?: string,"number"?: string,"parent_id"?: string | null,"qr_token"?: string,"responsible_group_id"?: string | null,"search"?: never,"serial_number"?: string | null,"status"?: Database["public"]['Enums']["asset_status"],"updated_at"?: string,"workspace_id"?: string,"year_built"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_asset_type_id_workspace_id_fkey"
      columns: ["asset_type_id","workspace_id"]
isOneToOne: false
      referencedRelation: "asset_types"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "assets_parent_id_workspace_id_fkey"
      columns: ["parent_id","workspace_id"]
isOneToOne: false
      referencedRelation: "asset_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "assets_parent_id_workspace_id_fkey"
      columns: ["parent_id","workspace_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "assets_responsible_group_id_workspace_id_fkey"
      columns: ["responsible_group_id","workspace_id"]
isOneToOne: false
      referencedRelation: "user_groups"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "assets_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "created_at": string,"created_by": string | null,"entity_id": string,"entity_type": string,"file_name": string,"file_url": string,"id": string,"mime": string,"size": number,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"entity_id": string,"entity_type": string,"file_name": string,"file_url": string,"id"?: string,"mime": string,"size": number,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"entity_id"?: string,"entity_type"?: string,"file_name"?: string,"file_url"?: string,"id"?: string,"mime"?: string,"size"?: number,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"counters": {
                  Row: {
                    "entity": string,"next_value": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "entity": string,"next_value"?: number,"workspace_id": string
                  }
                  Update: {
                    "entity"?: string,"next_value"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "counters_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"procedure_template_steps": {
                  Row: {
                    "created_at": string,"created_by": string | null,"field_type": Database["public"]['Enums']["procedure_field_type"],"id": string,"instruction": string | null,"position": number,"required": boolean,"template_id": string,"title": string,"unit": string | null,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"field_type"?: Database["public"]['Enums']["procedure_field_type"],"id"?: string,"instruction"?: string | null,"position": number,"required"?: boolean,"template_id": string,"title": string,"unit"?: string | null,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"field_type"?: Database["public"]['Enums']["procedure_field_type"],"id"?: string,"instruction"?: string | null,"position"?: number,"required"?: boolean,"template_id"?: string,"title"?: string,"unit"?: string | null,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "procedure_template_steps_template_id_workspace_id_fkey"
      columns: ["template_id","workspace_id"]
isOneToOne: false
      referencedRelation: "procedure_template_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "procedure_template_steps_template_id_workspace_id_fkey"
      columns: ["template_id","workspace_id"]
isOneToOne: false
      referencedRelation: "procedure_templates"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "procedure_template_steps_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"procedure_templates": {
                  Row: {
                    "created_at": string,"created_by": string | null,"description": string | null,"id": string,"is_release": boolean,"name": string,"number": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_release"?: boolean,"name": string,"number"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_release"?: boolean,"name"?: string,"number"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "procedure_templates_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"created_by": string | null,"full_name": string,"hourly_rate": number | null,"id": string,"job_title": string | null,"role": Database["public"]['Enums']["user_role"],"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"full_name"?: string,"hourly_rate"?: number | null,"id": string,"job_title"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"full_name"?: string,"hourly_rate"?: number | null,"id"?: string,"job_title"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"public_request_attempts": {
                  Row: {
                    "created_at": string,"id": number,"ip_hash": string,"qr_token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"ip_hash": string,"qr_token": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"ip_hash"?: string,"qr_token"?: string
                  }
                  Relationships: [
                    
                  ]
                },"time_entries": {
                  Row: {
                    "created_at": string,"created_by": string | null,"ended_at": string,"id": string,"minutes": number,"source": Database["public"]['Enums']["time_entry_source"],"started_at": string,"updated_at": string,"user_id": string,"work_order_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"ended_at": string,"id"?: string,"minutes": number,"source"?: Database["public"]['Enums']["time_entry_source"],"started_at": string,"updated_at"?: string,"user_id": string,"work_order_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"ended_at"?: string,"id"?: string,"minutes"?: number,"source"?: Database["public"]['Enums']["time_entry_source"],"started_at"?: string,"updated_at"?: string,"user_id"?: string,"work_order_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "time_entries_user_id_workspace_id_fkey"
      columns: ["user_id","workspace_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "time_entries_work_order_id_workspace_id_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_order_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "time_entries_work_order_id_workspace_id_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "time_entries_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"user_group_members": {
                  Row: {
                    "created_at": string,"created_by": string | null,"group_id": string,"id": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"group_id": string,"id"?: string,"updated_at"?: string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"group_id"?: string,"id"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_group_members_group_id_workspace_id_fkey"
      columns: ["group_id","workspace_id"]
isOneToOne: false
      referencedRelation: "user_groups"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "user_group_members_user_id_workspace_id_fkey"
      columns: ["user_id","workspace_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "user_group_members_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"user_groups": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"name": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_groups_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_notes": {
                  Row: {
                    "body": string,"created_at": string,"created_by": string | null,"id": string,"updated_at": string,"work_order_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"updated_at"?: string,"work_order_id": string,"workspace_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"updated_at"?: string,"work_order_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_order_notes_work_order_id_workspace_id_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_order_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_order_notes_work_order_id_workspace_id_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_order_notes_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_procedure_steps": {
                  Row: {
                    "check_result": Database["public"]['Enums']["check_result"] | null,"completed_at": string | null,"completed_by": string | null,"created_at": string,"created_by": string | null,"field_type": Database["public"]['Enums']["procedure_field_type"],"id": string,"instruction": string | null,"number_value": number | null,"photo_url": string | null,"position": number,"procedure_id": string,"required": boolean,"signature_url": string | null,"signed_at": string | null,"signed_by": string | null,"text_value": string | null,"title": string,"unit": string | null,"updated_at": string,"work_order_id": string,"workspace_id": string,"procedure_step_filled": boolean | null
                  }
                  ComputedFields: "procedure_step_filled"
                  Insert: {
                    "check_result"?: Database["public"]['Enums']["check_result"] | null,"completed_at"?: string | null,"completed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"field_type": Database["public"]['Enums']["procedure_field_type"],"id"?: string,"instruction"?: string | null,"number_value"?: number | null,"photo_url"?: string | null,"position": number,"procedure_id": string,"required"?: boolean,"signature_url"?: string | null,"signed_at"?: string | null,"signed_by"?: string | null,"text_value"?: string | null,"title": string,"unit"?: string | null,"updated_at"?: string,"work_order_id": string,"workspace_id": string
                  }
                  Update: {
                    "check_result"?: Database["public"]['Enums']["check_result"] | null,"completed_at"?: string | null,"completed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"field_type"?: Database["public"]['Enums']["procedure_field_type"],"id"?: string,"instruction"?: string | null,"number_value"?: number | null,"photo_url"?: string | null,"position"?: number,"procedure_id"?: string,"required"?: boolean,"signature_url"?: string | null,"signed_at"?: string | null,"signed_by"?: string | null,"text_value"?: string | null,"title"?: string,"unit"?: string | null,"updated_at"?: string,"work_order_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_order_procedure_steps_completed_by_fkey"
      columns: ["completed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_order_procedure_steps_procedure_id_workspace_id_fkey"
      columns: ["procedure_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_order_procedures"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_order_procedure_steps_signed_by_fkey"
      columns: ["signed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_order_procedure_steps_work_order_id_workspace_id_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_order_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_order_procedure_steps_work_order_id_workspace_id_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_order_procedure_steps_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_procedures": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"is_release": boolean,"name": string,"position": number,"status": Database["public"]['Enums']["procedure_status"],"template_id": string | null,"updated_at": string,"work_order_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_release"?: boolean,"name": string,"position": number,"status"?: Database["public"]['Enums']["procedure_status"],"template_id"?: string | null,"updated_at"?: string,"work_order_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_release"?: boolean,"name"?: string,"position"?: number,"status"?: Database["public"]['Enums']["procedure_status"],"template_id"?: string | null,"updated_at"?: string,"work_order_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_order_procedures_template_id_workspace_id_fkey"
      columns: ["template_id","workspace_id"]
isOneToOne: false
      referencedRelation: "procedure_template_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_order_procedures_template_id_workspace_id_fkey"
      columns: ["template_id","workspace_id"]
isOneToOne: false
      referencedRelation: "procedure_templates"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_order_procedures_work_order_id_workspace_id_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_order_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_order_procedures_work_order_id_workspace_id_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_order_procedures_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"work_orders": {
                  Row: {
                    "asset_id": string | null,"assigned_group_id": string | null,"assigned_user_ids": (string)[],"completed_at": string | null,"created_at": string,"created_by": string | null,"description": string | null,"due_date": string | null,"estimated_minutes": number | null,"id": string,"maintenance_plan_id": string | null,"number": string,"priority": Database["public"]['Enums']["work_order_priority"],"report_pdf_url": string | null,"reported_asset_status": Database["public"]['Enums']["reported_asset_status"] | null,"search": unknown,"source": Database["public"]['Enums']["work_order_source"],"start_date": string | null,"started_at": string | null,"status": Database["public"]['Enums']["work_order_status"],"subject": string,"timer_running_since": string | null,"type": Database["public"]['Enums']["work_order_type"],"updated_at": string,"work_request_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id"?: string | null,"assigned_group_id"?: string | null,"assigned_user_ids"?: (string)[],"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_date"?: string | null,"estimated_minutes"?: number | null,"id"?: string,"maintenance_plan_id"?: string | null,"number"?: string,"priority"?: Database["public"]['Enums']["work_order_priority"],"report_pdf_url"?: string | null,"reported_asset_status"?: Database["public"]['Enums']["reported_asset_status"] | null,"search"?: never,"source"?: Database["public"]['Enums']["work_order_source"],"start_date"?: string | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["work_order_status"],"subject": string,"timer_running_since"?: string | null,"type"?: Database["public"]['Enums']["work_order_type"],"updated_at"?: string,"work_request_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "asset_id"?: string | null,"assigned_group_id"?: string | null,"assigned_user_ids"?: (string)[],"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_date"?: string | null,"estimated_minutes"?: number | null,"id"?: string,"maintenance_plan_id"?: string | null,"number"?: string,"priority"?: Database["public"]['Enums']["work_order_priority"],"report_pdf_url"?: string | null,"reported_asset_status"?: Database["public"]['Enums']["reported_asset_status"] | null,"search"?: never,"source"?: Database["public"]['Enums']["work_order_source"],"start_date"?: string | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["work_order_status"],"subject"?: string,"timer_running_since"?: string | null,"type"?: Database["public"]['Enums']["work_order_type"],"updated_at"?: string,"work_request_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_orders_asset_id_workspace_id_fkey"
      columns: ["asset_id","workspace_id"]
isOneToOne: false
      referencedRelation: "asset_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_orders_asset_id_workspace_id_fkey"
      columns: ["asset_id","workspace_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_orders_assigned_group_id_workspace_id_fkey"
      columns: ["assigned_group_id","workspace_id"]
isOneToOne: false
      referencedRelation: "user_groups"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_orders_work_request_fkey"
      columns: ["work_request_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_request_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_orders_work_request_fkey"
      columns: ["work_request_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_requests"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_orders_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"work_requests": {
                  Row: {
                    "asset_id": string,"created_at": string,"created_by": string | null,"decided_at": string | null,"decided_by": string | null,"description": string,"failure_types": (Database["public"]['Enums']["failure_type"])[],"id": string,"number": string,"rejection_reason": string | null,"reported_asset_status": Database["public"]['Enums']["reported_asset_status"],"reporter_email": string | null,"reporter_user_id": string | null,"search": unknown,"status": Database["public"]['Enums']["work_request_status"],"updated_at": string,"work_order_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"description": string,"failure_types"?: (Database["public"]['Enums']["failure_type"])[],"id"?: string,"number"?: string,"rejection_reason"?: string | null,"reported_asset_status": Database["public"]['Enums']["reported_asset_status"],"reporter_email"?: string | null,"reporter_user_id"?: string | null,"search"?: never,"status"?: Database["public"]['Enums']["work_request_status"],"updated_at"?: string,"work_order_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "asset_id"?: string,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"description"?: string,"failure_types"?: (Database["public"]['Enums']["failure_type"])[],"id"?: string,"number"?: string,"rejection_reason"?: string | null,"reported_asset_status"?: Database["public"]['Enums']["reported_asset_status"],"reporter_email"?: string | null,"reporter_user_id"?: string | null,"search"?: never,"status"?: Database["public"]['Enums']["work_request_status"],"updated_at"?: string,"work_order_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_requests_asset_id_workspace_id_fkey"
      columns: ["asset_id","workspace_id"]
isOneToOne: false
      referencedRelation: "asset_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_requests_asset_id_workspace_id_fkey"
      columns: ["asset_id","workspace_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_requests_reporter_user_id_fkey"
      columns: ["reporter_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_requests_work_order_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_order_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_requests_work_order_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_requests_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "created_at": string,"created_by": string | null,"currency": string,"default_hourly_rate": number,"id": string,"locale": string,"name": string,"request_email_required": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"currency"?: string,"default_hourly_rate"?: number,"id"?: string,"locale"?: string,"name": string,"request_email_required"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"currency"?: string,"default_hourly_rate"?: number,"id"?: string,"locale"?: string,"name"?: string,"request_email_required"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "asset_list": {
                  Row: {
                    "asset_type_id": string | null,"category": Database["public"]['Enums']["asset_category"],"child_count": number | null,"criticality": number,"floorplan_x": number | null,"floorplan_y": number | null,"group_name": string | null,"id": string,"manufacturer": string | null,"model": string | null,"name": string,"number": string,"parent_id": string | null,"responsible_group_id": string | null,"serial_number": string | null,"status": Database["public"]['Enums']["asset_status"],"type_icon": string | null,"type_name": string | null,"updated_at": string,"workspace_id": string,"year_built": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "assets_asset_type_id_workspace_id_fkey"
      columns: ["asset_type_id","workspace_id"]
isOneToOne: false
      referencedRelation: "asset_types"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "assets_parent_id_workspace_id_fkey"
      columns: ["parent_id","workspace_id"]
isOneToOne: false
      referencedRelation: "asset_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "assets_parent_id_workspace_id_fkey"
      columns: ["parent_id","workspace_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "assets_responsible_group_id_workspace_id_fkey"
      columns: ["responsible_group_id","workspace_id"]
isOneToOne: false
      referencedRelation: "user_groups"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "assets_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"procedure_template_list": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"is_release": boolean,"name": string,"number": string,"step_count": number | null,"updated_at": string,"usage_count": number | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                           "created_at"?: string | null,"description"?: string | null,"id"?: string | null,"is_release"?: boolean | null,"name"?: string | null,"number"?: string | null,"step_count"?: never,"updated_at"?: string | null,"usage_count"?: never,"workspace_id"?: string | null
                         }
                        Update: {
                           "created_at"?: string | null,"description"?: string | null,"id"?: string | null,"is_release"?: boolean | null,"name"?: string | null,"number"?: string | null,"step_count"?: never,"updated_at"?: string | null,"usage_count"?: never,"workspace_id"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "procedure_templates_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_list": {
                  Row: {
                    "asset_id": string | null,"asset_name": string | null,"asset_number": string | null,"assigned_group_id": string | null,"assigned_user_ids": (string)[],"assignee_names": (string)[] | null,"booked_minutes": number | null,"completed_at": string | null,"created_at": string,"due_date": string | null,"estimated_minutes": number | null,"group_name": string | null,"id": string,"number": string,"priority": Database["public"]['Enums']["work_order_priority"],"reported_asset_status": Database["public"]['Enums']["reported_asset_status"] | null,"source": Database["public"]['Enums']["work_order_source"],"start_date": string | null,"started_at": string | null,"status": Database["public"]['Enums']["work_order_status"],"subject": string,"timer_running_since": string | null,"type": Database["public"]['Enums']["work_order_type"],"updated_at": string,"work_request_id": string | null,"work_request_number": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "work_orders_asset_id_workspace_id_fkey"
      columns: ["asset_id","workspace_id"]
isOneToOne: false
      referencedRelation: "asset_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_orders_asset_id_workspace_id_fkey"
      columns: ["asset_id","workspace_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_orders_assigned_group_id_workspace_id_fkey"
      columns: ["assigned_group_id","workspace_id"]
isOneToOne: false
      referencedRelation: "user_groups"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_orders_work_request_fkey"
      columns: ["work_request_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_request_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_orders_work_request_fkey"
      columns: ["work_request_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_requests"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_orders_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"work_request_list": {
                  Row: {
                    "asset_criticality": number,"asset_id": string,"asset_name": string,"asset_number": string,"attachment_count": number | null,"created_at": string,"description": string,"failure_types": (Database["public"]['Enums']["failure_type"])[],"id": string,"number": string,"rejection_reason": string | null,"reported_asset_status": Database["public"]['Enums']["reported_asset_status"],"reporter_email": string | null,"reporter_name": string | null,"reporter_user_id": string | null,"status": Database["public"]['Enums']["work_request_status"],"updated_at": string,"work_order_id": string | null,"work_order_number": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "work_requests_asset_id_workspace_id_fkey"
      columns: ["asset_id","workspace_id"]
isOneToOne: false
      referencedRelation: "asset_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_requests_asset_id_workspace_id_fkey"
      columns: ["asset_id","workspace_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_requests_reporter_user_id_fkey"
      columns: ["reporter_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_requests_work_order_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_order_list"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_requests_work_order_fkey"
      columns: ["work_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "work_requests_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "app_can_execute_work_order":
{ Args: { "p_work_order_id": string }; Returns: boolean
                           },
"app_can_manage_masterdata":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"app_can_plan":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"app_is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"app_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["user_role"]
                           },
"app_workspace_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"approve_work_request":
{ Args: { "p_description": string,"p_group_id": string,"p_priority": Database["public"]['Enums']["work_order_priority"],"p_request_id": string,"p_subject": string,"p_type": Database["public"]['Enums']["work_order_type"] }; Returns: string
                           },
"asset_ancestors":
{ Args: { "p_asset_id": string }; Returns: {
              "depth": number,"id": string,"name": string,"number": string
            }[]
                           },
"asset_status_after_completion":
{ Args: { "p_asset_id": string,"p_work_order_id": string }; Returns: Database["public"]['Enums']["asset_status"]
                           },
"asset_status_after_report":
{ Args: { "p_current": Database["public"]['Enums']["asset_status"],"p_reported": Database["public"]['Enums']["reported_asset_status"] }; Returns: Database["public"]['Enums']["asset_status"]
                           },
"asset_subtree":
{ Args: { "p_asset_id": string }; Returns: {
              "depth": number,"id": string,"name": string,"number": string,"qr_token": string
            }[]
                           },
"attach_procedure_template":
{ Args: { "p_template_id": string,"p_work_order_id": string }; Returns: string
                           },
"cancel_work_order":
{ Args: { "p_work_order_id": string }; Returns: undefined
                           },
"complete_work_order":
{ Args: { "p_work_order_id": string }; Returns: undefined
                           },
"finish_work_order":
{ Args: { "p_work_order_id": string }; Returns: undefined
                           },
"generate_qr_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"import_assets":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"lock_executable_work_order":
{ Args: { "p_work_order_id": string }; Returns: {
              "asset_id": string | null,
"assigned_group_id": string | null,
"assigned_user_ids": (string)[],
"completed_at": string | null,
"created_at": string,
"created_by": string | null,
"description": string | null,
"due_date": string | null,
"estimated_minutes": number | null,
"id": string,
"maintenance_plan_id": string | null,
"number": string,
"priority": Database["public"]['Enums']["work_order_priority"],
"report_pdf_url": string | null,
"reported_asset_status": Database["public"]['Enums']["reported_asset_status"] | null,
"search": unknown,
"source": Database["public"]['Enums']["work_order_source"],
"start_date": string | null,
"started_at": string | null,
"status": Database["public"]['Enums']["work_order_status"],
"subject": string,
"timer_running_since": string | null,
"type": Database["public"]['Enums']["work_order_type"],
"updated_at": string,
"work_request_id": string | null,
"workspace_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "work_orders"
        isOneToOne: true
        isSetofReturn: false
      } },
"move_work_order_procedure":
{ Args: { "p_direction": number,"p_procedure_id": string }; Returns: undefined
                           },
"next_number":
{ Args: { "p_entity": string }; Returns: number
                           },
"next_number_for":
{ Args: { "p_entity": string,"p_workspace_id": string }; Returns: number
                           },
"pause_work_order":
{ Args: { "p_work_order_id": string }; Returns: undefined
                           },
"prefix_tsquery":
{ Args: { "p_query": string }; Returns: unknown
                           },
"procedure_step_filled":
{ Args: { "s": Omit<Database["public"]['Tables']["work_order_procedure_steps"]['Row'], Database["public"]['Tables']["work_order_procedure_steps"]['ComputedFields']> }; Returns: boolean
                           },
"public_asset_by_token":
{ Args: { "p_token": string }; Returns: {
              "email_required": boolean,"id": string,"image_url": string,"name": string,"number": string,"status": Database["public"]['Enums']["asset_status"],"workspace_name": string
            }[]
                           },
"refresh_procedure_states":
{ Args: { "p_work_order_id": string }; Returns: undefined
                           },
"reject_work_request":
{ Args: { "p_reason": string,"p_request_id": string }; Returns: undefined
                           },
"remove_work_order_procedure":
{ Args: { "p_procedure_id": string }; Returns: undefined
                           },
"reopen_work_order":
{ Args: { "p_work_order_id": string }; Returns: undefined
                           },
"save_procedure_step":
{ Args: { "p_check_result"?: string,"p_clear"?: boolean,"p_file_path"?: string,"p_number_value"?: number,"p_step_id": string,"p_text_value"?: string }; Returns: Database["public"]['Enums']["work_order_status"]
                           },
"save_procedure_template":
{ Args: { "p_description": string,"p_id": string,"p_is_release": boolean,"p_name": string,"p_steps": Json }; Returns: string
                           },
"search_assets":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "category": Database["public"]['Enums']["asset_category"],"id": string,"name": string,"number": string,"parent_name": string,"rank": number,"status": Database["public"]['Enums']["asset_status"],"type_name": string
            }[]
                           },
"set_work_order_report":
{ Args: { "p_path": string,"p_work_order_id": string }; Returns: undefined
                           },
"start_work_order":
{ Args: { "p_work_order_id": string }; Returns: undefined
                           },
"stop_work_order_timer":
{ Args: { "p_work_order_id": string }; Returns: undefined
                           },
"submit_public_work_request":
{ Args: { "p_asset_id": string,"p_description": string,"p_email": string,"p_failure_types": (string)[],"p_ip_hash": string,"p_limit_per_ip"?: number,"p_limit_per_token"?: number,"p_reported_asset_status": string,"p_token": string }; Returns: {
              "id": string,"number": string,"workspace_id": string
            }[]
                           },
"work_order_completion_blockers":
{ Args: { "p_work_order_id": string }; Returns: (string)[]
                           }
          }
          Enums: {
            "asset_category": "location"|"asset","asset_status": "in_operation"|"restricted"|"stopped","check_result": "ok"|"not_ok"|"na","failure_type": "mechanical"|"electrical"|"software"|"other","procedure_field_type": "check"|"number"|"text"|"photo"|"signature","procedure_status": "locked"|"open"|"done","reported_asset_status": "running"|"restricted"|"stopped","time_entry_source": "timer"|"manual"|"ai","user_role": "admin"|"planner"|"technician","work_order_priority": "low"|"medium"|"high"|"urgent","work_order_source": "manual"|"work_request"|"maintenance_plan","work_order_status": "open"|"in_progress"|"done"|"cancelled","work_order_type": "preventive"|"inspection"|"repair","work_request_status": "new"|"approved"|"rejected"|"done"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "asset_category": ["location", "asset"],"asset_status": ["in_operation", "restricted", "stopped"],"check_result": ["ok", "not_ok", "na"],"failure_type": ["mechanical", "electrical", "software", "other"],"procedure_field_type": ["check", "number", "text", "photo", "signature"],"procedure_status": ["locked", "open", "done"],"reported_asset_status": ["running", "restricted", "stopped"],"time_entry_source": ["timer", "manual", "ai"],"user_role": ["admin", "planner", "technician"],"work_order_priority": ["low", "medium", "high", "urgent"],"work_order_source": ["manual", "work_request", "maintenance_plan"],"work_order_status": ["open", "in_progress", "done", "cancelled"],"work_order_type": ["preventive", "inspection", "repair"],"work_request_status": ["new", "approved", "rejected", "done"]
          }
        }
} as const
