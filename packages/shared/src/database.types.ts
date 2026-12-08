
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
                },"workspaces": {
                  Row: {
                    "created_at": string,"created_by": string | null,"currency": string,"default_hourly_rate": number,"id": string,"locale": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"currency"?: string,"default_hourly_rate"?: number,"id"?: string,"locale"?: string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"currency"?: string,"default_hourly_rate"?: number,"id"?: string,"locale"?: string,"name"?: string,"updated_at"?: string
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
                }
          }
          Functions: {
            "app_can_manage_masterdata":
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
"asset_ancestors":
{ Args: { "p_asset_id": string }; Returns: {
              "depth": number,"id": string,"name": string,"number": string
            }[]
                           },
"asset_subtree":
{ Args: { "p_asset_id": string }; Returns: {
              "depth": number,"id": string,"name": string,"number": string,"qr_token": string
            }[]
                           },
"generate_qr_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"import_assets":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"next_number":
{ Args: { "p_entity": string }; Returns: number
                           },
"prefix_tsquery":
{ Args: { "p_query": string }; Returns: unknown
                           },
"search_assets":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "category": Database["public"]['Enums']["asset_category"],"id": string,"name": string,"number": string,"parent_name": string,"rank": number,"status": Database["public"]['Enums']["asset_status"],"type_name": string
            }[]
                           }
          }
          Enums: {
            "asset_category": "location"|"asset","asset_status": "in_operation"|"restricted"|"stopped","user_role": "admin"|"planner"|"technician"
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
            "asset_category": ["location", "asset"],"asset_status": ["in_operation", "restricted", "stopped"],"user_role": ["admin", "planner", "technician"]
          }
        }
} as const
