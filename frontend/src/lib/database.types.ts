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
      blocks: {
        Row: {
          blocked_mid: string
          blocked_name: string | null
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_mid: string
          blocked_name?: string | null
          created_at?: string
          user_id: string
        }
        Update: {
          blocked_mid?: string
          blocked_name?: string | null
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      game_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          payload: Json | null
          player_id: string | null
          session_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          payload?: Json | null
          player_id?: string | null
          session_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          payload?: Json | null
          player_id?: string | null
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      game_history: {
        Row: {
          game: string
          id: string
          inserted_at: string
          my_score: number
          opp_name: string
          opp_score: number
          outcome: string
          played_at: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          game: string
          id?: string
          inserted_at?: string
          my_score?: number
          opp_name?: string
          opp_score?: number
          outcome: string
          played_at?: string
          session_id: string
          user_id: string
        }
        Update: {
          game?: string
          id?: string
          inserted_at?: string
          my_score?: number
          opp_name?: string
          opp_score?: number
          outcome?: string
          played_at?: string
          session_id?: string
          user_id?: string
        }
        Relationships: []
      }
      game_sessions: {
        Row: {
          end_at: string | null
          game_type: string
          id: string
          result: Json | null
          room_id: string | null
          start_at: string | null
          status: string
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          end_at?: string | null
          game_type: string
          id: string
          result?: Json | null
          room_id?: string | null
          start_at?: string | null
          status?: string
          winner_id?: string | null
        }
        Update: {
          end_at?: string | null
          game_type?: string
          id?: string
          result?: Json | null
          room_id?: string | null
          start_at?: string | null
          status?: string
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_sessions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      game_state: {
        Row: {
          session_id: string
          state: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          session_id: string
          state: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          session_id?: string
          state?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_state_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      player_stats: {
        Row: {
          avatar: string
          device_id: string
          games: number
          nickname: string
          updated_at: string
          user_id: string | null
          wins: number
        }
        ComputedFields: never
        Insert: {
          avatar?: string
          device_id: string
          games?: number
          nickname: string
          updated_at?: string
          user_id?: string | null
          wins?: number
        }
        Update: {
          avatar?: string
          device_id?: string
          games?: number
          nickname?: string
          updated_at?: string
          user_id?: string | null
          wins?: number
        }
        Relationships: []
      }
      players: {
        Row: {
          avatar_id: string
          created_at: string
          id: string
          nickname: string
        }
        ComputedFields: never
        Insert: {
          avatar_id?: string
          created_at?: string
          id: string
          nickname: string
        }
        Update: {
          avatar_id?: string
          created_at?: string
          id?: string
          nickname?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar: string
          created_at: string
          id: string
          nickname: string
          unlocked: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar?: string
          created_at?: string
          id: string
          nickname: string
          unlocked?: string[]
          updated_at?: string
        }
        Update: {
          avatar?: string
          created_at?: string
          id?: string
          nickname?: string
          unlocked?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      rate_log: {
        Row: {
          created_at: string
          id: number
          ip: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          ip: string
          kind: string
        }
        Update: {
          created_at?: string
          id?: never
          ip?: string
          kind?: string
        }
        Relationships: []
      }
      record_log: {
        Row: {
          created_at: string
          game: string
          id: number
          ip: string | null
          key: string
          session_id: string
          win: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game: string
          id?: never
          ip?: string | null
          key: string
          session_id: string
          win: boolean
        }
        Update: {
          created_at?: string
          game?: string
          id?: never
          ip?: string | null
          key?: string
          session_id?: string
          win?: boolean
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          detail: string | null
          game: string | null
          id: number
          reason: string
          reporter_mid: string
          reporter_user: string | null
          room_code: string | null
          status: string
          target_mid: string
          target_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          game?: string | null
          id?: never
          reason: string
          reporter_mid: string
          reporter_user?: string | null
          room_code?: string | null
          status?: string
          target_mid: string
          target_name?: string | null
        }
        Update: {
          created_at?: string
          detail?: string | null
          game?: string | null
          id?: never
          reason?: string
          reporter_mid?: string
          reporter_user?: string | null
          room_code?: string | null
          status?: string
          target_mid?: string
          target_name?: string | null
        }
        Relationships: []
      }
      room_players: {
        Row: {
          connection_status: string
          is_ready: boolean
          joined_at: string
          player_id: string
          room_id: string
          score: number
        }
        ComputedFields: never
        Insert: {
          connection_status?: string
          is_ready?: boolean
          joined_at?: string
          player_id: string
          room_id: string
          score?: number
        }
        Update: {
          connection_status?: string
          is_ready?: boolean
          joined_at?: string
          player_id?: string
          room_id?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "room_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_players_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          created_at: string
          current_game: string | null
          expires_at: string | null
          host_id: string | null
          id: string
          room_code: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_game?: string | null
          expires_at?: string | null
          host_id?: string | null
          id?: string
          room_code: string
          status?: string
        }
        Update: {
          created_at?: string
          current_game?: string | null
          expires_at?: string | null
          host_id?: string | null
          id?: string
          room_code?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      session_wins: {
        Row: {
          created_at: string
          session_id: string
          winner_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          session_id: string
          winner_key: string
        }
        Update: {
          created_at?: string
          session_id?: string
          winner_key?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cleanup_old_data: { Args: Record<PropertyKey, never>; Returns: undefined }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      log_room: {
        Args: { p_avatar: string; p_code: string; p_host: string; p_nickname: string }
        Returns: boolean
      }
      log_session: {
        Args: { p_code: string; p_game: string; p_result?: Json; p_session: string; p_winner?: string }
        Returns: boolean
      }
      match_restricted_until: { Args: { p_mid: string }; Returns: string }
      merge_guest: { Args: { p_device: string }; Returns: undefined }
      rate_ok: { Args: { p_kind: string; p_limit: number }; Returns: boolean }
      record_game: {
        Args: {
          p_avatar: string
          p_device: string
          p_game: string
          p_nickname: string
          p_session: string
          p_win: boolean
        }
        Returns: string
      }
      report_player: {
        Args: {
          p_detail: string
          p_game: string
          p_name: string
          p_reason: string
          p_reporter: string
          p_room: string
          p_target: string
        }
        Returns: boolean
      }
      request_ip: { Args: Record<PropertyKey, never>; Returns: string }
      top_players: {
        Args: { p_device: string; p_n?: number }
        Returns: {
          avatar: string
          games: number
          me: boolean
          nickname: string
          wins: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
