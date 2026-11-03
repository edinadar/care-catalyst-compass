export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      action_items: {
        Row: {
          case_id: string
          created_at: string
          detail: string | null
          document_id: string | null
          done: boolean
          id: string
          priority: string
          title: string
        }
        Insert: {
          case_id: string
          created_at?: string
          detail?: string | null
          document_id?: string | null
          done?: boolean
          id?: string
          priority?: string
          title: string
        }
        Update: {
          case_id?: string
          created_at?: string
          detail?: string | null
          document_id?: string | null
          done?: boolean
          id?: string
          priority?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "action_items_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_log: {
        Row: {
          actor_id: string | null
          case_id: string
          created_at: string
          id: string
          kind: string
          message: string
        }
        Insert: {
          actor_id?: string | null
          case_id: string
          created_at?: string
          id?: string
          kind: string
          message: string
        }
        Update: {
          actor_id?: string | null
          case_id?: string
          created_at?: string
          id?: string
          kind?: string
          message?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      cases: {
        Row: {
          admission_date: string | null
          assigned_reviewer_id: string | null
          case_code: string | null
          created_at: string
          discharge_date: string | null
          estimated_cost: number | null
          hospital: string
          id: string
          insurer: string
          is_demo: boolean
          needs_human_review: boolean
          patient_email: string | null
          patient_name: string
          patient_relation: string | null
          patient_user_id: string | null
          policy_number: string | null
          procedure_name: string | null
          readiness_score: number
          status: Database["public"]["Enums"]["case_status"]
          tpa: string | null
          updated_at: string
        }
        Insert: {
          admission_date?: string | null
          assigned_reviewer_id?: string | null
          case_code?: string | null
          created_at?: string
          discharge_date?: string | null
          estimated_cost?: number | null
          hospital: string
          id?: string
          insurer: string
          is_demo?: boolean
          needs_human_review?: boolean
          patient_email?: string | null
          patient_name: string
          patient_relation?: string | null
          patient_user_id?: string | null
          policy_number?: string | null
          procedure_name?: string | null
          readiness_score?: number
          status?: Database["public"]["Enums"]["case_status"]
          tpa?: string | null
          updated_at?: string
        }
        Update: {
          admission_date?: string | null
          assigned_reviewer_id?: string | null
          case_code?: string | null
          created_at?: string
          discharge_date?: string | null
          estimated_cost?: number | null
          hospital?: string
          id?: string
          insurer?: string
          is_demo?: boolean
          needs_human_review?: boolean
          patient_email?: string | null
          patient_name?: string
          patient_relation?: string | null
          patient_user_id?: string | null
          policy_number?: string | null
          procedure_name?: string | null
          readiness_score?: number
          status?: Database["public"]["Enums"]["case_status"]
          tpa?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      checklist_items: {
        Row: {
          checklist_id: string
          doc_type: string
          guidance: string | null
          id: string
          label: string
          required: boolean
          sort_order: number
        }
        Insert: {
          checklist_id: string
          doc_type: string
          guidance?: string | null
          id?: string
          label: string
          required?: boolean
          sort_order?: number
        }
        Update: {
          checklist_id?: string
          doc_type?: string
          guidance?: string | null
          id?: string
          label?: string
          required?: boolean
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "checklist_items_checklist_id_fkey"
            columns: ["checklist_id"]
            isOneToOne: false
            referencedRelation: "checklists"
            referencedColumns: ["id"]
          },
        ]
      }
      checklists: {
        Row: {
          created_at: string
          entity_name: string
          id: string
          is_demo: boolean
          name: string
          scope_type: string
          source: string
          source_date: string
        }
        Insert: {
          created_at?: string
          entity_name: string
          id?: string
          is_demo?: boolean
          name: string
          scope_type: string
          source: string
          source_date: string
        }
        Update: {
          created_at?: string
          entity_name?: string
          id?: string
          is_demo?: boolean
          name?: string
          scope_type?: string
          source?: string
          source_date?: string
        }
        Relationships: []
      }
      coverage_insurers: {
        Row: {
          name: string
        }
        Insert: {
          name: string
        }
        Update: {
          name?: string
        }
        Relationships: []
      }
      coverage_mappings: {
        Row: {
          care_type: string
          id: string
          insurer: string
          maximum_amount: number
          procedure_code: string
          tpa: string
          waiting_period: string
        }
        Insert: {
          care_type: string
          id?: string
          insurer: string
          maximum_amount: number
          procedure_code: string
          tpa: string
          waiting_period: string
        }
        Update: {
          care_type?: string
          id?: string
          insurer?: string
          maximum_amount?: number
          procedure_code?: string
          tpa?: string
          waiting_period?: string
        }
        Relationships: [
          {
            foreignKeyName: "coverage_mappings_insurer_fkey"
            columns: ["insurer"]
            isOneToOne: false
            referencedRelation: "coverage_insurers"
            referencedColumns: ["name"]
          },
          {
            foreignKeyName: "coverage_mappings_procedure_code_fkey"
            columns: ["procedure_code"]
            isOneToOne: false
            referencedRelation: "coverage_procedures"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "coverage_mappings_tpa_fkey"
            columns: ["tpa"]
            isOneToOne: false
            referencedRelation: "coverage_tpas"
            referencedColumns: ["name"]
          },
        ]
      }
      coverage_procedures: {
        Row: {
          code: string
          name: string
        }
        Insert: {
          code: string
          name: string
        }
        Update: {
          code?: string
          name?: string
        }
        Relationships: []
      }
      coverage_sources: {
        Row: {
          id: string
          mapping_id: string
          original_insurer_cell: string
          source_file: string
          source_note: string
          source_row: number
          source_sheet: string
        }
        Insert: {
          id?: string
          mapping_id: string
          original_insurer_cell: string
          source_file: string
          source_note: string
          source_row: number
          source_sheet: string
        }
        Update: {
          id?: string
          mapping_id?: string
          original_insurer_cell?: string
          source_file?: string
          source_note?: string
          source_row?: number
          source_sheet?: string
        }
        Relationships: [
          {
            foreignKeyName: "coverage_sources_mapping_id_fkey"
            columns: ["mapping_id"]
            isOneToOne: false
            referencedRelation: "coverage_mappings"
            referencedColumns: ["id"]
          },
        ]
      }
      coverage_tpas: {
        Row: {
          name: string
        }
        Insert: {
          name: string
        }
        Update: {
          name?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          ai_summary: string | null
          case_id: string
          created_at: string
          doc_type: string
          file_name: string | null
          id: string
          mime_type: string | null
          size_bytes: number | null
          status: Database["public"]["Enums"]["doc_status"]
          storage_path: string | null
          uploaded_by: string | null
        }
        Insert: {
          ai_summary?: string | null
          case_id: string
          created_at?: string
          doc_type: string
          file_name?: string | null
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["doc_status"]
          storage_path?: string | null
          uploaded_by?: string | null
        }
        Update: {
          ai_summary?: string | null
          case_id?: string
          created_at?: string
          doc_type?: string
          file_name?: string | null
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["doc_status"]
          storage_path?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      reviewer_notes: {
        Row: {
          case_id: string
          created_at: string
          id: string
          note: string
          reviewer_id: string | null
          reviewer_name: string | null
          status_set: Database["public"]["Enums"]["case_status"] | null
        }
        Insert: {
          case_id: string
          created_at?: string
          id?: string
          note: string
          reviewer_id?: string | null
          reviewer_name?: string | null
          status_set?: Database["public"]["Enums"]["case_status"] | null
        }
        Update: {
          case_id?: string
          created_at?: string
          id?: string
          note?: string
          reviewer_id?: string | null
          reviewer_name?: string | null
          status_set?: Database["public"]["Enums"]["case_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "reviewer_notes_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      validation_results: {
        Row: {
          case_id: string
          confidence: number | null
          created_at: string
          doc_type: string
          document_id: string | null
          explanation: string | null
          id: string
          issue: string | null
          source: string
          status: Database["public"]["Enums"]["doc_status"]
        }
        Insert: {
          case_id: string
          confidence?: number | null
          created_at?: string
          doc_type: string
          document_id?: string | null
          explanation?: string | null
          id?: string
          issue?: string | null
          source?: string
          status: Database["public"]["Enums"]["doc_status"]
        }
        Update: {
          case_id?: string
          confidence?: number | null
          created_at?: string
          doc_type?: string
          document_id?: string | null
          explanation?: string | null
          id?: string
          issue?: string | null
          source?: string
          status?: Database["public"]["Enums"]["doc_status"]
        }
        Relationships: [
          {
            foreignKeyName: "validation_results_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "validation_results_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_edit_case: { Args: { _case_id: string }; Returns: boolean }
      can_view_case: { Args: { _case_id: string }; Returns: boolean }
      case_code_initials: { Args: { value: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      replace_document_actions: {
        Args: { _actions: Json; _document_id: string; _storage_path: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "reviewer" | "patient"
      case_status:
        | "draft"
        | "documents_pending"
        | "ready_for_review"
        | "under_review"
        | "needs_info"
        | "review_complete"
      doc_status: "present" | "missing" | "needs_attention" | "unclear"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "reviewer", "patient"],
      case_status: [
        "draft",
        "documents_pending",
        "ready_for_review",
        "under_review",
        "needs_info",
        "review_complete",
      ],
      doc_status: ["present", "missing", "needs_attention", "unclear"],
    },
  },
} as const
