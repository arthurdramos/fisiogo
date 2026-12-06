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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      billing_reports: {
        Row: {
          created_at: string
          id: string
          patient_id: string
          pdf_path: string
          session_ids: string[]
          total: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          patient_id: string
          pdf_path: string
          session_ids: string[]
          total: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          patient_id?: string
          pdf_path?: string
          session_ids?: string[]
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_reports_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_hours: {
        Row: {
          fim: string
          id: string
          inicio: string
          user_id: string
          weekday: number
        }
        Insert: {
          fim: string
          id?: string
          inicio: string
          user_id: string
          weekday: number
        }
        Update: {
          fim?: string
          id?: string
          inicio?: string
          user_id?: string
          weekday?: number
        }
        Relationships: []
      }
      booking_requests: {
        Row: {
          created_at: string
          duration_min: number
          id: string
          nome: string
          notificado_em: string | null
          public_token: string
          respondido_em: string | null
          scheduled_at: string
          session_id: string | null
          status: string
          telefone: string
          user_id: string
        }
        Insert: {
          created_at?: string
          duration_min: number
          id?: string
          nome: string
          notificado_em?: string | null
          public_token?: string
          respondido_em?: string | null
          scheduled_at: string
          session_id?: string | null
          status?: string
          telefone: string
          user_id: string
        }
        Update: {
          created_at?: string
          duration_min?: number
          id?: string
          nome?: string
          notificado_em?: string | null
          public_token?: string
          respondido_em?: string | null
          scheduled_at?: string
          session_id?: string | null
          status?: string
          telefone?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_requests_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_settings: {
        Row: {
          antecedencia_horas: number
          ativo: boolean
          created_at: string
          duracao_min: number
          janela_dias: number
          slug: string
          updated_at: string
          user_id: string
        }
        Insert: {
          antecedencia_horas?: number
          ativo?: boolean
          created_at?: string
          duracao_min?: number
          janela_dias?: number
          slug: string
          updated_at?: string
          user_id: string
        }
        Update: {
          antecedencia_horas?: number
          ativo?: boolean
          created_at?: string
          duracao_min?: number
          janela_dias?: number
          slug?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cakto_webhook_events: {
        Row: {
          cakto_order_id: string | null
          created_at: string
          email: string | null
          event: string
          id: string
          matched_user_id: string | null
          payload: Json | null
        }
        Insert: {
          cakto_order_id?: string | null
          created_at?: string
          email?: string | null
          event: string
          id?: string
          matched_user_id?: string | null
          payload?: Json | null
        }
        Update: {
          cakto_order_id?: string | null
          created_at?: string
          email?: string | null
          event?: string
          id?: string
          matched_user_id?: string | null
          payload?: Json | null
        }
        Relationships: []
      }
      calendar_feeds: {
        Row: {
          created_at: string
          so_iniciais: boolean
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string
          so_iniciais?: boolean
          token?: string
          user_id: string
        }
        Update: {
          created_at?: string
          so_iniciais?: boolean
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      patient_contacts: {
        Row: {
          created_at: string
          id: string
          nome: string
          patient_id: string
          relacao: string | null
          telefone: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          nome: string
          patient_id: string
          relacao?: string | null
          telefone?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          patient_id?: string
          relacao?: string | null
          telefone?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_contacts_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_payments: {
        Row: {
          created_at: string
          data: string
          id: string
          observacao: string | null
          patient_id: string
          user_id: string
          valor: number
        }
        Insert: {
          created_at?: string
          data?: string
          id?: string
          observacao?: string | null
          patient_id: string
          user_id: string
          valor: number
        }
        Update: {
          created_at?: string
          data?: string
          id?: string
          observacao?: string | null
          patient_id?: string
          user_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "patient_payments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_reminder_digests: {
        Row: {
          created_at: string
          dia: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dia: string
          user_id: string
        }
        Update: {
          created_at?: string
          dia?: string
          user_id?: string
        }
        Relationships: []
      }
      patients: {
        Row: {
          ap_historico: string | null
          cidade: string | null
          cpf: string | null
          created_at: string
          custo_sessao: number | null
          data_nascimento: string | null
          email: string | null
          endereco: string | null
          id: string
          nome: string
          observacoes: string | null
          queixa_principal: string | null
          telefone: string | null
          template_atendimentos_realizados: string | null
          template_estado_geral: string | null
          template_observacoes_evolucoes: string | null
          template_sinais_vitais: string | null
          updated_at: string
          user_id: string
          valor_sessao: number | null
        }
        Insert: {
          ap_historico?: string | null
          cidade?: string | null
          cpf?: string | null
          created_at?: string
          custo_sessao?: number | null
          data_nascimento?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          queixa_principal?: string | null
          telefone?: string | null
          template_atendimentos_realizados?: string | null
          template_estado_geral?: string | null
          template_observacoes_evolucoes?: string | null
          template_sinais_vitais?: string | null
          updated_at?: string
          user_id: string
          valor_sessao?: number | null
        }
        Update: {
          ap_historico?: string | null
          cidade?: string | null
          cpf?: string | null
          created_at?: string
          custo_sessao?: number | null
          data_nascimento?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          queixa_principal?: string | null
          telefone?: string | null
          template_atendimentos_realizados?: string | null
          template_estado_geral?: string | null
          template_observacoes_evolucoes?: string | null
          template_sinais_vitais?: string | null
          updated_at?: string
          user_id?: string
          valor_sessao?: number | null
        }
        Relationships: []
      }
      professional_profile: {
        Row: {
          agencia: string | null
          banco: string | null
          chave_pix: string | null
          conta: string | null
          cpf: string | null
          created_at: string
          crefito: string | null
          lgpd_aceite_em: string | null
          nome: string | null
          telefone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          agencia?: string | null
          banco?: string | null
          chave_pix?: string | null
          conta?: string | null
          cpf?: string | null
          created_at?: string
          crefito?: string | null
          lgpd_aceite_em?: string | null
          nome?: string | null
          telefone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          agencia?: string | null
          banco?: string | null
          chave_pix?: string | null
          conta?: string | null
          cpf?: string | null
          created_at?: string
          crefito?: string | null
          lgpd_aceite_em?: string | null
          nome?: string | null
          telefone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      session_reminder_scheduler_credentials: {
        Row: {
          id: boolean
          token: string
        }
        Insert: {
          id?: boolean
          token: string
        }
        Update: {
          id?: boolean
          token?: string
        }
        Relationships: []
      }
      recibos: {
        Row: {
          created_at: string
          id: string
          pagador_cpf: string | null
          pagador_nome: string | null
          patient_id: string
          pdf_path: string
          periodo: string
          session_ids: string[]
          total: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          pagador_cpf?: string | null
          pagador_nome?: string | null
          patient_id: string
          pdf_path: string
          periodo: string
          session_ids: string[]
          total: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          pagador_cpf?: string | null
          pagador_nome?: string | null
          patient_id?: string
          pdf_path?: string
          periodo?: string
          session_ids?: string[]
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recibos_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          confirm_token: string
          created_at: string
          custo_registrado: number | null
          duration_min: number
          id: string
          lembrete_enviado: boolean
          lembrete_paciente_em: string | null
          notes_evolucao: string | null
          paciente_respondeu_em: string | null
          paciente_resposta: string | null
          pago: boolean
          pago_em: string | null
          pago_via: string | null
          patient_id: string
          scheduled_at: string
          status: string
          updated_at: string
          user_id: string
          valor_cobrado: number | null
        }
        Insert: {
          confirm_token?: string
          created_at?: string
          custo_registrado?: number | null
          duration_min?: number
          id?: string
          lembrete_enviado?: boolean
          lembrete_paciente_em?: string | null
          notes_evolucao?: string | null
          paciente_respondeu_em?: string | null
          paciente_resposta?: string | null
          pago?: boolean
          pago_em?: string | null
          pago_via?: string | null
          patient_id: string
          scheduled_at: string
          status?: string
          updated_at?: string
          user_id: string
          valor_cobrado?: number | null
        }
        Update: {
          confirm_token?: string
          created_at?: string
          custo_registrado?: number | null
          duration_min?: number
          id?: string
          lembrete_enviado?: boolean
          lembrete_paciente_em?: string | null
          notes_evolucao?: string | null
          paciente_respondeu_em?: string | null
          paciente_resposta?: string | null
          pago?: boolean
          pago_em?: string | null
          pago_via?: string | null
          patient_id?: string
          scheduled_at?: string
          status?: string
          updated_at?: string
          user_id?: string
          valor_cobrado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sessions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_attribution: {
        Row: {
          created_at: string
          first_seen_at: string | null
          landing_path: string | null
          provider: string | null
          referrer: string | null
          user_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        Insert: {
          created_at?: string
          first_seen_at?: string | null
          landing_path?: string | null
          provider?: string | null
          referrer?: string | null
          user_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          created_at?: string
          first_seen_at?: string | null
          landing_path?: string | null
          provider?: string | null
          referrer?: string | null
          user_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cakto_subscription_id: string | null
          created_at: string
          current_period_end: string | null
          id: string
          mp_preapproval_id: string | null
          plano: string | null
          provider: string | null
          reengagement_email_sent_at: string | null
          status: string
          trial_ends_at: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cakto_subscription_id?: string | null
          created_at?: string
          current_period_end?: string | null
          id?: string
          mp_preapproval_id?: string | null
          plano?: string | null
          provider?: string | null
          reengagement_email_sent_at?: string | null
          status?: string
          trial_ends_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cakto_subscription_id?: string | null
          created_at?: string
          current_period_end?: string | null
          id?: string
          mp_preapproval_id?: string | null
          plano?: string | null
          provider?: string | null
          reengagement_email_sent_at?: string | null
          status?: string
          trial_ends_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      treatment_exercises: {
        Row: {
          created_at: string
          id: string
          nome: string
          observacao: string | null
          plan_id: string
          series_reps: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          nome: string
          observacao?: string | null
          plan_id: string
          series_reps?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          observacao?: string | null
          plan_id?: string
          series_reps?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatment_exercises_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "treatment_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_plans: {
        Row: {
          created_at: string
          id: string
          objetivos: string | null
          patient_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          objetivos?: string | null
          patient_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          objetivos?: string | null
          patient_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatment_plans_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: true
            referencedRelation: "patients"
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_booking_request: { Args: { p_id: string }; Returns: Json }
      ensure_professional_profile: {
        Args: {
          _crefito: string
          _lgpd_aceite: boolean
          _nome: string
          _telefone: string
          _user_id: string
        }
        Returns: undefined
      }
      ensure_subscription: { Args: { _user_id: string }; Returns: boolean }
      get_admin_dashboard: { Args: never; Returns: Json }
      get_auth_email_recipient_name: {
        Args: { _email: string }
        Returns: string
      }
      get_booking_page: { Args: { p_slug: string }; Returns: Json }
      get_calendar_feed: {
        Args: { p_token: string }
        Returns: {
          duration_min: number
          paciente_nome: string
          paciente_resposta: string
          scheduled_at: string
          session_id: string
          so_iniciais: boolean
          status: string
          updated_at: string
        }[]
      }
      get_session_by_confirm_token: {
        Args: { p_token: string }
        Returns: {
          duration_min: number
          paciente_primeiro_nome: string
          paciente_resposta: string
          profissional_nome: string
          scheduled_at: string
          status: string
        }[]
      }
      get_user_id_by_email: { Args: { p_email: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      phone_key: { Args: { p: string }; Returns: string }
      request_booking: {
        Args: {
          p_inicio: string
          p_nome: string
          p_slug: string
          p_telefone: string
        }
        Returns: string
      }
      respond_session_by_confirm_token: {
        Args: { p_resposta: string; p_token: string }
        Returns: boolean
      }
      verify_session_reminder_key: {
        Args: { candidate: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
    },
  },
} as const
