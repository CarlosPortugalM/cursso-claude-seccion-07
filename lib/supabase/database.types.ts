// Tipos del esquema público de Supabase.
// Escritos a mano a partir de `supabase/migrations/` porque el MCP no estaba
// disponible en la sesión. Si el esquema cambia, regenéralos con
// `supabase gen types typescript --project-id <ref>`.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      games: {
        Row: {
          cat: string;
          color: string;
          cover: string;
          created_at: string;
          id: string;
          long: string;
          short: string;
          sort_order: number;
          title: string;
        };
        Insert: {
          cat: string;
          color: string;
          cover: string;
          created_at?: string;
          id: string;
          long: string;
          short: string;
          sort_order: number;
          title: string;
        };
        Update: {
          cat?: string;
          color?: string;
          cover?: string;
          created_at?: string;
          id?: string;
          long?: string;
          short?: string;
          sort_order?: number;
          title?: string;
        };
        Relationships: [];
      };
      scores: {
        Row: {
          created_at: string;
          game_id: string;
          id: string;
          player_name: string;
          score: number;
        };
        Insert: {
          created_at?: string;
          game_id: string;
          id: string;
          player_name: string;
          score: number;
        };
        Update: {
          created_at?: string;
          game_id?: string;
          id?: string;
          player_name?: string;
          score?: number;
        };
        Relationships: [
          {
            foreignKeyName: "scores_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      game_stats: {
        Row: {
          best: number;
          game_id: string;
          plays: number;
        };
        Relationships: [];
      };
      leaderboard: {
        Row: {
          created_at: string;
          game_id: string;
          player_name: string;
          rank: number;
          score: number;
        };
        Relationships: [];
      };
      top_players_24h: {
        Row: {
          created_at: string;
          game_id: string;
          player_name: string;
          score: number;
        };
        Relationships: [];
      };
    };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];
export type Views<T extends keyof PublicSchema["Views"]> =
  PublicSchema["Views"][T]["Row"];
